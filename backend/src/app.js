import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { z, ZodError } from 'zod';
import { seedCategories } from './db.js';
import { randomUUID } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import {createRecordService,paginate} from './services/records.js';
import { money, validMoney, validDate, validMonth, validPassword } from './validation.js';
export { money } from './validation.js';
const credentials = z.object({email:z.string().email().max(100).transform(s=>s.toLowerCase().trim()), remember:z.boolean().optional().default(false), password:z.string().refine(validPassword,'Password must be at least 8 characters and at most 72 UTF-8 bytes')});
const categorySchema = z.object({name:z.string().trim().min(2).max(40),kind:z.enum(['income','expense'])});
const transactionSchema = z.object({title:z.string().trim().min(1).max(100),amount:z.number().refine(validMoney,'Enter a positive amount with up to two decimal places'),kind:z.enum(['income','expense']),category_id:z.number().int().positive().nullable().optional(),date:z.string().refine(validDate,'Invalid date'),note:z.string().max(500).default('')});
const budgetSchema = z.object({category_id:z.number().int().positive(),amount:z.number().refine(validMoney,'Enter a positive amount with up to two decimal places'),month:z.string().refine(validMonth,'Invalid month')});
export function createApp(db, secret = process.env.JWT_SECRET) {
 if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
 const app=express(); const records=createRecordService(db);
 // Single response contract for every JSON response. DELETE success remains HTTP 204.
 app.use((req,res,next)=>{const json=res.json.bind(res);res.json=body=>res.statusCode<400?json({code:0,message:'ok',data:body}):json({code:res.statusCode*100,message:body?.error||'Request failed',data:null});next()});
 app.use(helmet()); app.use(cors({origin:process.env.CLIENT_ORIGIN||'http://localhost:5173'})); app.use(express.json({limit:'64kb'}));
 const auth=(req,res,next)=>{try {const token=req.headers.authorization?.replace(/^Bearer /,''); if(!token)return res.status(401).json({error:'Authentication required'}); const payload=jwt.verify(token,secret,{algorithms:['HS256']}); const user=db.prepare('SELECT id,name,email,role,active FROM users WHERE id=?').get(payload.sub); if(!user||!user.active)return res.status(401).json({error:'Account unavailable'});if(!payload.jti||!db.prepare('SELECT 1 FROM auth_sessions WHERE id=? AND user_id=? AND expires_at>?').get(payload.jti,user.id,Math.floor(Date.now()/1000)))return res.status(401).json({error:'Session ended'});req.sessionId=payload.jti;req.user=user; next();}catch{return res.status(401).json({error:'Invalid or expired session'});}};
 const admin=(req,res,next)=>req.user.role==='admin'?next():res.status(403).json({error:'Admin access only'});
 const sign=(user,remember=false)=>{const jti=randomUUID();const expires=Math.floor(Date.now()/1000)+(remember?2592000:43200);db.prepare('DELETE FROM auth_sessions WHERE expires_at<=?').run(Math.floor(Date.now()/1000));db.prepare('INSERT INTO auth_sessions(id,user_id,expires_at) VALUES (?,?,?)').run(jti,user.id,expires);return jwt.sign({role:user.role},secret,{subject:String(user.id),jwtid:jti,expiresIn:remember?'30d':'12h',algorithm:'HS256'});};
 const publicUser=u=>({id:u.id,name:u.name,email:u.email,role:u.role});
 const safe=fn=>(req,res,next)=>{try{fn(req,res,next)}catch(e){next(e)}};
 const id=req=>{const n=Number(req.params.id); if(!Number.isSafeInteger(n)||n<1)throw new Error('Invalid ID');return n;};
 app.get('/api/health',(_q,r)=>r.json({ok:true}));
 const limiter=rateLimit({windowMs:15*60*1000,limit:40,message:{error:'Too many authentication attempts. Try again later.'},standardHeaders:'draft-7',legacyHeaders:false});
 app.post('/api/auth/register',limiter,safe((req,res)=>{const data=credentials.extend({name:z.string().trim().min(2).max(50)}).parse(req.body);if(db.prepare('SELECT 1 FROM users WHERE email=?').get(data.email))return res.status(409).json({error:'Email is already registered'});const hash=bcrypt.hashSync(data.password,12);const result=db.prepare('INSERT INTO users(name,email,password_hash) VALUES (?,?,?)').run(data.name,data.email,hash);seedCategories(db,result.lastInsertRowid); const user=db.prepare('SELECT id,name,email,role FROM users WHERE id=?').get(result.lastInsertRowid);db.prepare('INSERT INTO sessions_audit(user_id,action) VALUES (?,?)').run(user.id,'register');res.status(201).json({user:publicUser(user),token:sign(user,data.remember)});}));
 app.post('/api/auth/login',limiter,safe((req,res)=>{const data=credentials.parse(req.body);const user=db.prepare('SELECT * FROM users WHERE email=?').get(data.email);if(!user||!bcrypt.compareSync(data.password,user.password_hash)||!user.active)return res.status(401).json({error:'Invalid email or password'});db.prepare('INSERT INTO sessions_audit(user_id,action) VALUES (?,?)').run(user.id,'login');res.json({user:publicUser(user),token:sign(user,data.remember)});}));
 app.get('/api/auth/google/config',limiter,(_req,res)=>{res.set('Cache-Control','no-store');const clientId=process.env.GOOGLE_CLIENT_ID||'';if(!clientId)return res.json({clientId:''});const nonce=randomUUID();const now=Math.floor(Date.now()/1000);db.prepare('DELETE FROM oauth_nonces WHERE expires_at<=?').run(now);db.prepare('INSERT INTO oauth_nonces(nonce,expires_at) VALUES (?,?)').run(nonce,now+600);res.json({clientId,nonce});});
 app.post('/api/auth/google',limiter,async(req,res,next)=>{try{const clientId=process.env.GOOGLE_CLIENT_ID;if(!clientId)return res.status(503).json({error:'Google sign-in is not configured'});const d=z.object({credential:z.string().min(10).max(12000),nonce:z.string().uuid()}).parse(req.body);const n=db.prepare('DELETE FROM oauth_nonces WHERE nonce=? AND expires_at>?').run(d.nonce,Math.floor(Date.now()/1000));if(!n.changes)return res.status(400).json({error:'Sign-in expired. Reload and try again.'});let claims;try{claims=(await new OAuth2Client(clientId).verifyIdToken({idToken:d.credential,audience:clientId})).getPayload()}catch{return res.status(401).json({error:'Google could not verify your identity'})}if(!claims?.email_verified||claims.nonce!==d.nonce||!claims.sub||!claims.email)return res.status(401).json({error:'Google identity could not be confirmed'});let user=db.prepare('SELECT u.* FROM google_identities g JOIN users u ON u.id=g.user_id WHERE g.google_sub=?').get(claims.sub);if(!user){const email=claims.email.toLowerCase();if(db.prepare('SELECT 1 FROM users WHERE email=?').get(email))return res.status(409).json({error:'This email is already registered. Sign in with your password.'});user=db.transaction(()=>{const result=db.prepare('INSERT INTO users(name,email,password_hash) VALUES (?,?,?)').run(String(claims.name||email.split('@')[0]).slice(0,50),email,bcrypt.hashSync(randomUUID()+randomUUID(),12));db.prepare('INSERT INTO google_identities(google_sub,user_id) VALUES (?,?)').run(claims.sub,result.lastInsertRowid);seedCategories(db,result.lastInsertRowid);return db.prepare('SELECT * FROM users WHERE id=?').get(result.lastInsertRowid)})()}if(!user.active)return res.status(403).json({error:'Account unavailable'});db.prepare('INSERT INTO sessions_audit(user_id,action) VALUES (?,?)').run(user.id,'google_login');res.json({user:publicUser(user),token:sign(user,false)});}catch(e){next(e)}});
 app.patch('/api/auth/password',auth,limiter,safe((req,res)=>{const d=z.object({currentPassword:z.string().max(128),newPassword:z.string().min(12).refine(validPassword,'Use 12 or more characters, up to 72 UTF-8 bytes')}).parse(req.body);const row=db.prepare('SELECT password_hash FROM users WHERE id=?').get(req.user.id);if(!bcrypt.compareSync(d.currentPassword,row.password_hash))return res.status(400).json({error:'Current password is incorrect'});if(d.currentPassword===d.newPassword)return res.status(400).json({error:'Choose a different new password'});db.transaction(()=>{db.prepare('UPDATE users SET password_hash=? WHERE id=?').run(bcrypt.hashSync(d.newPassword,12),req.user.id);db.prepare('DELETE FROM auth_sessions WHERE user_id=? AND id<>?').run(req.user.id,req.sessionId)})();res.json({ok:true});}));
 app.get('/api/auth/me',auth,(req,res)=>res.json({user:publicUser(req.user)}));
 app.patch('/api/auth/me',auth,safe((req,res)=>{const d=z.object({name:z.string().trim().min(2).max(50)}).parse(req.body);db.transaction(()=>{db.prepare('UPDATE users SET name=? WHERE id=?').run(d.name,req.user.id);db.prepare('INSERT INTO sessions_audit(user_id,action) VALUES (?,?)').run(req.user.id,'profile_update')})();res.json({user:publicUser(db.prepare('SELECT id,name,email,role FROM users WHERE id=?').get(req.user.id))});}));
 app.post('/api/auth/logout',auth,(req,res)=>{db.prepare('DELETE FROM auth_sessions WHERE id=?').run(req.sessionId);db.prepare('INSERT INTO sessions_audit(user_id,action) VALUES (?,?)').run(req.user.id,'logout');res.json({ok:true});});
 app.get('/api/categories',auth,safe((req,res)=>res.json(paginate(db.prepare('SELECT * FROM categories WHERE user_id=? ORDER BY kind,name').all(req.user.id).filter(c=>!req.query.search||c.name.toLowerCase().includes(String(req.query.search).toLowerCase())),req.query))));
 const transactionSelect='SELECT t.*,c.name AS category FROM transactions t LEFT JOIN categories c ON t.category_id=c.id';
 app.get('/api/transactions',auth,safe((req,res)=>{let query=transactionSelect+' WHERE t.user_id=?';const args=[req.user.id];if(req.query.kind){if(!['income','expense'].includes(req.query.kind))return res.status(400).json({error:'Invalid kind'});query+=' AND t.kind=?';args.push(req.query.kind)}if(req.query.month!==undefined){if(!validMonth(req.query.month))return res.status(400).json({error:'Invalid month'});query+=' AND substr(t.date,1,7)=?';args.push(req.query.month)}if(req.query.search){query+=' AND (t.title LIKE ? OR t.note LIKE ? OR c.name LIKE ?)';const s='%'+String(req.query.search).slice(0,80)+'%';args.push(s,s,s)}res.json(paginate(db.prepare(query+' ORDER BY t.date DESC,t.id DESC').all(...args),req.query));}));
 const budgetSelect=`SELECT b.*,c.name AS category,COALESCE((SELECT SUM(t.amount_cents) FROM transactions t WHERE t.user_id=b.user_id AND t.category_id=b.category_id AND t.kind='expense' AND substr(t.date,1,7)=b.month),0) AS spent_cents FROM budgets b JOIN categories c ON b.category_id=c.id`;
 app.get('/api/budgets',auth,safe((req,res)=>{let query=budgetSelect+' WHERE b.user_id=?',params=[req.user.id];if(req.query.month!==undefined){if(!validMonth(req.query.month))return res.status(400).json({error:'Invalid month'});query+=' AND b.month=?';params.push(req.query.month)}res.json(paginate(db.prepare(query+' ORDER BY b.month DESC,c.name').all(...params).filter(b=>!req.query.search||b.category.toLowerCase().includes(String(req.query.search).toLowerCase())),req.query));}));
 app.get('/api/summary',auth,safe((req,res)=>{if(req.query.month!==undefined&&!validMonth(req.query.month))return res.status(400).json({error:'Invalid month'});const month=req.query.month||new Date().toISOString().slice(0,7);const totals=db.prepare(`SELECT kind,COALESCE(SUM(amount_cents),0) total FROM transactions WHERE user_id=? AND substr(date,1,7)=? GROUP BY kind`).all(req.user.id,month);const byCategory=db.prepare(`SELECT COALESCE(c.name,'Uncategorized') category,SUM(t.amount_cents) total FROM transactions t LEFT JOIN categories c ON t.category_id=c.id WHERE t.user_id=? AND t.kind='expense' AND substr(t.date,1,7)=? GROUP BY COALESCE(c.name,'Uncategorized') ORDER BY total DESC`).all(req.user.id,month);const balance=db.prepare("SELECT COALESCE(SUM(CASE WHEN kind='income' THEN amount_cents ELSE -amount_cents END),0) total FROM transactions WHERE user_id=? AND substr(date,1,7)<=?").get(req.user.id,month).total;res.json({month,balance_cents:balance,income_cents:totals.find(t=>t.kind==='income')?.total||0,expense_cents:totals.find(t=>t.kind==='expense')?.total||0,by_category:byCategory});}));
 app.get('/api/history',auth,safe((req,res)=>{const month=req.query.month;if(!validMonth(month))return res.status(400).json({error:'Invalid month'});const rows=[];for(let i=5;i>=0;i--){const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-i);const m=d.toISOString().slice(0,7);const totals=db.prepare("SELECT kind,SUM(amount_cents) total FROM transactions WHERE user_id=? AND substr(date,1,7)=? GROUP BY kind").all(req.user.id,m);rows.push({month:m,income_cents:totals.find(t=>t.kind==='income')?.total||0,expense_cents:totals.find(t=>t.kind==='expense')?.total||0});}res.json(rows);}));
 app.get('/api/admin/stats',auth,admin,(_req,res)=>res.json({users:db.prepare('SELECT COUNT(*) n FROM users').get().n,active:db.prepare('SELECT COUNT(*) n FROM users WHERE active=1').get().n,transactions:db.prepare('SELECT COUNT(*) n FROM transactions').get().n,budgets:db.prepare('SELECT COUNT(*) n FROM budgets').get().n,goals:db.prepare('SELECT COUNT(*) n FROM savings_goals').get().n}));
 app.get('/api/admin/users',auth,admin,(_req,res)=>res.json(db.prepare('SELECT id,name,email,role,active,created_at FROM users ORDER BY id DESC').all()));
 app.patch('/api/admin/users/:id',auth,admin,safe((req,res)=>{const d=z.object({active:z.boolean().optional(),role:z.enum(['user','admin']).optional(),name:z.string().trim().min(2).max(50).optional(),email:z.string().email().max(100).transform(s=>s.toLowerCase()).optional()}).refine(x=>Object.keys(x).length>0).parse(req.body);const target=id(req);if(target===req.user.id&&(d.active===false||d.role==='user'))return res.status(400).json({error:'Cannot remove your own admin access'});const result=db.prepare('UPDATE users SET active=COALESCE(?,active),role=COALESCE(?,role),name=COALESCE(?,name),email=COALESCE(?,email) WHERE id=?').run(d.active===undefined?null:Number(d.active),d.role??null,d.name??null,d.email??null,target);if(!result.changes)return res.status(404).json({error:'User not found'});if(d.active===false||(target!==req.user.id&&(d.email||d.role)))db.prepare('DELETE FROM auth_sessions WHERE user_id=?').run(target);db.prepare('INSERT INTO sessions_audit(user_id,action) VALUES (?,?)').run(req.user.id,'admin_update:'+target);res.json(db.prepare('SELECT id,name,email,role,active FROM users WHERE id=?').get(target));}));
 const goalSchema=z.object({name:z.string().trim().min(1).max(100),target:z.number().refine(validMoney,'Invalid target'),saved:z.number().refine(v=>v===0||validMoney(v),'Invalid saved amount')});
 app.get('/api/goals',auth,safe((req,res)=>res.json(paginate(db.prepare('SELECT * FROM savings_goals WHERE user_id=? ORDER BY id DESC').all(req.user.id).filter(g=>!req.query.search||g.name.toLowerCase().includes(String(req.query.search).toLowerCase())),req.query))));
 // Shared REST controllers: validate input, delegate business operations, handle status.
 for(const [type,schema] of Object.entries({categories:categorySchema,transactions:transactionSchema,budgets:budgetSchema,goals:goalSchema})){
  const path='/api/'+type, item=path+'/:id';
  app.get(item,auth,safe((req,res)=>{const row=records.detail(type,req.user.id,id(req));return row?res.json(row):res.status(404).json({error:'Record not found'})}));
  app.post(path,auth,safe((req,res)=>res.status(201).json(records.create(type,req.user.id,schema.parse(req.body)))));
  app.put(item,auth,safe((req,res)=>{const row=records.update(type,req.user.id,id(req),schema.parse(req.body));return row?res.json(row):res.status(404).json({error:'Record not found'})}));
  app.delete(item,auth,safe((req,res)=>records.delete(type,req.user.id,id(req))?res.status(204).end():res.status(404).json({error:'Record not found'})));
 }
 // Explicit administrator read/update access for one selected owner's financial records.
 // Every route checks the current actor's administrator role before accessing data.
 const adminOwner=req=>{
  const n=Number(req.params.userId);
  if(!Number.isSafeInteger(n)||n<1)throw new Error('Invalid ID');
  return db.prepare('SELECT id FROM users WHERE id=?').get(n)?.id??null;
 };
 const adminRecordId=req=>{
  const n=Number(req.params.recordId);
  if(!Number.isSafeInteger(n)||n<1)throw new Error('Invalid ID');
  return n;
 };
 for(const [type,schema] of Object.entries({categories:categorySchema,transactions:transactionSchema,budgets:budgetSchema,goals:goalSchema})){
  const root='/api/admin/users/:userId/'+type;
  const listSql={
   categories:'SELECT * FROM categories WHERE user_id=? ORDER BY kind,name',
   transactions:transactionSelect+' WHERE t.user_id=? ORDER BY t.date DESC,t.id DESC',
   budgets:budgetSelect+' WHERE b.user_id=? ORDER BY b.month DESC,c.name',
   goals:'SELECT * FROM savings_goals WHERE user_id=? ORDER BY id DESC',
  }[type];
  app.get(root,auth,admin,safe((req,res)=>{
   const owner=adminOwner(req);
   if(owner===null)return res.status(404).json({error:'User not found'});
   // Resolve each detail via the owner's scoped service, including derived budget usage.
   let rows=db.prepare(listSql).all(owner);
   const search=String(req.query.search??'').toLowerCase();
   if(search)rows=rows.filter(row=>String(row.name??row.title??row.category??'').toLowerCase().includes(search));
   if(type==='transactions'){
    if(req.query.month!==undefined){if(!validMonth(req.query.month))return res.status(400).json({error:'Invalid month'});rows=rows.filter(row=>row.date.slice(0,7)===req.query.month)}
    if(req.query.kind!==undefined){if(!['income','expense'].includes(req.query.kind))return res.status(400).json({error:'Invalid kind'});rows=rows.filter(row=>row.kind===req.query.kind)}
   }
   if(type==='budgets'&&req.query.month!==undefined){if(!validMonth(req.query.month))return res.status(400).json({error:'Invalid month'});rows=rows.filter(row=>row.month===req.query.month)}
   return res.json(paginate(rows,req.query));
  }));
  app.get(root+'/:recordId',auth,admin,safe((req,res)=>{
   const owner=adminOwner(req);
   if(owner===null)return res.status(404).json({error:'User not found'});
   const row=records.detail(type,owner,adminRecordId(req));
   return row?res.json(row):res.status(404).json({error:'Record not found'});
  }));
  app.put(root+'/:recordId',auth,admin,safe((req,res)=>{
   const owner=adminOwner(req);
   if(owner===null)return res.status(404).json({error:'User not found'});
   const recordId=adminRecordId(req);
   // Do not leak which other owner possesses an out-of-scope record.
   if(!records.detail(type,owner,recordId))return res.status(404).json({error:'Record not found'});
   const row=records.update(type,owner,recordId,schema.parse(req.body));
   db.prepare('INSERT INTO sessions_audit(user_id,action) VALUES (?,?)').run(req.user.id,'admin_record_update:'+type+':'+owner+':'+recordId);
   return res.json(row);
  }));
 }
 app.use((_req,res)=>res.status(404).json({error:'Route not found'}));
 app.use((err,req,res,next)=>{if(err.httpStatus)return res.status(err.httpStatus).json({error:err.message});if(err.type==='entity.parse.failed')return res.status(400).json({error:'Malformed JSON'});if(err.type==='entity.too.large')return res.status(413).json({error:'Request too large'});if(err instanceof ZodError)return res.status(400).json({error:err.issues.map(x=>x.message).join(', ')});if(err.code?.startsWith('SQLITE_CONSTRAINT'))return res.status(409).json({error:'This record already exists or has invalid data'});if(err.message==='Invalid ID'||err.message?.startsWith('Category does not'))return res.status(400).json({error:err.message});console.error(err);res.status(500).json({error:'Unexpected server error'});});
 return app;
}
