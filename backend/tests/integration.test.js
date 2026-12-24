import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import bcrypt from 'bcryptjs';
import {randomBytes} from 'node:crypto';
import {openDatabase,seedCategories} from '../src/db.js';
import {createApp} from '../src/app.js';
delete process.env.GOOGLE_CLIENT_ID;
const db=openDatabase(':memory:');
const server=createApp(db,'test-only-0123456789abcdef0123456789').listen(0,'127.0.0.1');
await once(server,'listening');
after(async()=>{await new Promise(resolve=>server.close(resolve));db.close()});
const url='http://127.0.0.1:'+server.address().port+'/api';
let token,second,admin,tx,budget,goal,cat,custom,userId,otherId;
const password=randomBytes(24).toString('base64url');
async function call(path,method='GET',body,auth=token){const r=await fetch(url+path,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});const envelope=r.status===204?null:await r.json().catch(()=>null);if(envelope){assert.equal(typeof envelope.code,'number');assert.equal(typeof envelope.message,'string');assert.ok('data' in envelope);assert.equal(envelope.code===0,r.ok)}return {status:r.status,data:envelope?.data??null,envelope}}
test('health',async()=>assert.equal((await call('/health')).status,200));
test('registration and validation',async()=>{assert.equal((await call('/auth/register','POST',{name:'Test',email:'bad',password:'short'},null)).status,400);const r=await call('/auth/register','POST',{name:'Alex Test',email:'alex@example.test',password},null);assert.equal(r.status,201);token=r.data.token;userId=r.data.user.id;assert.equal(r.data.user.role,'user');assert.equal((await call('/auth/register','POST',{name:'Alex Test',email:'alex@example.test',password},null)).status,409)});
test('correct and incorrect password login',async()=>{assert.equal((await call('/auth/login','POST',{email:'alex@example.test',password:'incorrect-123'},null)).status,401);assert.equal((await call('/auth/login','POST',{email:'alex@example.test',password},null)).status,200)});
test('protected endpoints and profile',async()=>{assert.equal((await call('/auth/me','GET',undefined,null)).status,401);assert.equal((await call('/auth/me')).data.user.name,'Alex Test');assert.equal((await call('/auth/me','PATCH',{name:'Alex Updated'})).status,200);assert.equal((await call('/auth/me')).data.user.name,'Alex Updated')});
test('seed and create custom category',async()=>{const r=await call('/categories');assert.ok(r.data.length>=10);cat=r.data.find(c=>c.kind==='expense').id;const a=await call('/categories','POST',{name:'Travel fund',kind:'expense'});assert.equal(a.status,201);custom=a.data.id});
test('edit category and list',async()=>{assert.equal((await call('/categories/'+custom,'PUT',{name:'Travel',kind:'expense'})).status,200);assert.ok((await call('/categories')).data.some(c=>c.name==='Travel'))});
test('create transaction with explicit date',async()=>{const r=await call('/transactions','POST',{title:'Coffee',amount:4.50,kind:'expense',date:'2026-11-20',category_id:cat,note:'Cafe'});assert.equal(r.status,201);tx=r.data.id;assert.equal(r.data.amount_cents,450);assert.equal(r.data.date,'2026-11-20')});
test('date and amount validation',async()=>{for(const d of [{date:'2026-02-30',amount:1},{date:'2026-11-20',amount:-1},{date:'2026-11-20',amount:0.001}])assert.equal((await call('/transactions','POST',{title:'Bad',kind:'expense',...d})).status,400)});
test('filter by month, kind and search',async()=>{assert.equal((await call('/transactions?month=2026-11&kind=expense&search=Coffee')).data.length,1);assert.equal((await call('/transactions?month=2026-12')).data.length,0);assert.equal((await call('/transactions?month=2026-13')).status,400)});
test('edit transaction into another month',async()=>{assert.equal((await call('/transactions/'+tx,'PUT',{title:'Coffee',amount:5,kind:'expense',date:'2026-12-01',category_id:cat})).status,200);assert.equal((await call('/transactions?month=2026-11')).data.length,0);assert.equal((await call('/transactions?month=2026-12')).data.length,1)});
test('create and update monthly budget',async()=>{let r=await call('/budgets','POST',{category_id:cat,amount:100,month:'2026-12'});assert.equal(r.status,201);budget=r.data.id;assert.equal(r.data.spent_cents,500);assert.equal((await call('/budgets/'+budget,'PUT',{category_id:cat,amount:120,month:'2026-12'})).data.amount_cents,12000);assert.equal((await call('/budgets?month=2026-12')).data.length,1)});
test('summary and history reflect real records',async()=>{let r=await call('/summary?month=2026-12');assert.equal(r.data.expense_cents,500);assert.equal(r.data.balance_cents,-500);r=await call('/history?month=2026-12');assert.equal(r.data.length,6);assert.equal(r.data.at(-1).expense_cents,500)});
test('create, edit and list savings goal',async()=>{const r=await call('/goals','POST',{name:'Holiday',target:1000,saved:100});assert.equal(r.status,201);goal=r.data.id;assert.equal((await call('/goals/'+goal,'PUT',{name:'Holiday',target:1200,saved:200})).data.saved_cents,20000);assert.equal((await call('/goals')).data.length,1)});
test('other account isolation and admin denial',async()=>{const r=await call('/auth/register','POST',{name:'Second Test',email:'second@example.test',password},null);second=r.data.token;otherId=r.data.user.id;assert.equal((await call('/transactions','GET',undefined,second)).data.length,0);assert.equal((await call('/transactions/'+tx,'DELETE',undefined,second)).status,404);assert.equal((await call('/goals/'+goal,'DELETE',undefined,second)).status,404);assert.equal((await call('/admin/users','GET',undefined,second)).status,403);assert.equal((await call('/admin/stats','GET',undefined,second)).status,403)});
test('admin account management and statistics',async()=>{const row=db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,'admin')").run('Administrator','admin@example.test',bcrypt.hashSync(password,4));seedCategories(db,row.lastInsertRowid);let r=await call('/auth/login','POST',{email:'admin@example.test',password},null);assert.equal(r.status,200);admin=r.data.token;assert.equal((await call('/admin/users','GET',undefined,admin)).data.length,3);assert.equal((await call('/admin/stats','GET',undefined,admin)).data.users,3);r=await call('/admin/users/'+otherId,'PATCH',{name:'Second Updated',email:'updated@example.test'},admin);assert.equal(r.status,200);assert.equal(r.data.name,'Second Updated');assert.equal((await call('/auth/me','GET',undefined,second)).status,401);assert.equal((await call('/admin/users/'+otherId,'PATCH',{active:false},admin)).status,200);assert.equal((await call('/auth/login','POST',{email:'updated@example.test',password},null)).status,401);assert.equal((await call('/admin/users/'+otherId,'PATCH',{active:true},admin)).status,200)});
test('Google sign-in refuses unconfigured requests',async()=>{assert.equal((await call('/auth/google/config','GET',undefined,null)).data.clientId,'');assert.equal((await call('/auth/google','POST',{credential:'invalid',nonce:'invalid'},null)).status,503)});
test('delete records and verify removal',async()=>{for(const [path,id] of [['transactions',tx],['budgets',budget],['goals',goal],['categories',custom]])assert.equal((await call('/'+path+'/'+id,'DELETE')).status,204);assert.equal((await call('/transactions')).data.length,0);assert.equal((await call('/budgets')).data.length,0);assert.equal((await call('/goals')).data.length,0)});
test('profile rejects invalid names, persists valid changes and protects other users',async()=>{assert.equal((await call('/auth/me','PATCH',{name:'   '})).status,400);let r=await call('/auth/me','PATCH',{name:'  Settings Verified  ',role:'admin',email:'bad@example.test'});assert.equal(r.status,200);assert.equal(r.data.user.name,'Settings Verified');assert.equal(r.data.user.role,'user');assert.equal(r.data.user.email,'alex@example.test');r=await call('/auth/me');assert.equal(r.data.user.name,'Settings Verified');assert.equal((await call('/auth/password','PATCH',{currentPassword:'incorrect',newPassword:'Valid-test-password-123'})).status,400);assert.equal((await call('/auth/password','PATCH',{currentPassword:password,newPassword:password})).status,400)});
test('password change and logout revoke sessions',async()=>{const r=await call('/auth/login','POST',{email:'alex@example.test',password},null);const oldSession=r.data.token;assert.equal((await call('/auth/password','PATCH',{currentPassword:password,newPassword:'New-test-password-456'})).status,200);assert.equal((await call('/auth/me','GET',undefined,oldSession)).status,401);assert.equal((await call('/auth/login','POST',{email:'alex@example.test',password:'New-test-password-456'},null)).status,200);assert.equal((await call('/auth/logout','POST')).status,200);assert.equal((await call('/auth/me')).status,401)});

test('administrator can complete full personal CRUD and detail flow for every business module',async()=>{
 const c=await call('/categories','POST',{name:'Admin travel',kind:'expense'},admin);assert.equal(c.status,201);const category_id=c.data.id;
 for (const [type,body,update] of [
  ['transactions',{title:'Admin test',amount:13,kind:'expense',category_id,date:'2026-12-12',note:'E2E'}, {title:'Updated admin test',amount:15}],
  ['budgets',{category_id,amount:100,month:'2026-12'},{amount:180}],
  ['goals',{name:'Admin goal',target:100,saved:10},{saved:30}],
  ['categories',{name:'Admin misc',kind:'expense'},{name:'Updated admin misc'}],
 ]){
  const created=await call('/'+type,'POST',body,admin);assert.equal(created.status,201);const path='/'+type+'/'+created.data.id;
  assert.equal((await call(path,'GET',undefined,admin)).status,200);
  assert.equal((await call(path,'PUT',{...body,...update},admin)).status,200);
  assert.equal((await call(path,'GET',undefined,second)).status,401); // session revoked during admin account edit
  assert.equal((await call(path,'DELETE',undefined,admin)).status,204);
  assert.equal((await call(path,'GET',undefined,admin)).status,404);
 }
 assert.equal((await call('/categories/'+category_id,'DELETE',undefined,admin)).status,204);
});
test('record detail and list pagination protect ownership and validate page size',async()=>{
 const r=await call('/auth/login','POST',{email:'updated@example.test',password},null);assert.equal(r.status,200);const other=r.data.token;
 const c=await call('/categories','POST',{name:'Private category',kind:'expense'},other);assert.equal(c.status,201);
 assert.equal((await call('/categories/'+c.data.id,'GET',undefined,admin)).status,404);
 assert.equal((await call('/categories/'+c.data.id,'GET',undefined,other)).data.name,'Private category');
 const p=await call('/categories?page=1&pageSize=2','GET',undefined,other);
 assert.equal(p.status,200);assert.equal(p.data.items.length,2);assert.ok(p.data.total>=10);
 assert.equal((await call('/categories?page=0','GET',undefined,other)).status,400);
 const filtered=await call('/categories?search=private&page=1&pageSize=10','GET',undefined,other);
 assert.equal(filtered.data.total,1);
});

test('admin can inspect and edit selected owner records without crossing tenant boundary',async()=>{
 const login=await call('/auth/login','POST',{email:'updated@example.test',password},null);
 assert.equal(login.status,200);
 const ownerToken=login.data.token;
 const ownerId=otherId;
 const base='/admin/users/'+ownerId;
 const category=(await call('/categories','POST',{name:'Scoped expense',kind:'expense'},ownerToken)).data;
 const tx=(await call('/transactions','POST',{title:'Owner coffee',amount:11,kind:'expense',category_id:category.id,date:'2026-12-14',note:'original'},ownerToken)).data;
 const budget=(await call('/budgets','POST',{category_id:category.id,amount:120,month:'2026-12'},ownerToken)).data;
 const goal=(await call('/goals','POST',{name:'Owner goal',target:400,saved:40},ownerToken)).data;
 const cases=[
  ['categories',category,{name:'Scoped travel',kind:'expense'}],
  ['transactions',tx,{title:'Corrected coffee',amount:12,kind:'expense',category_id:category.id,date:'2026-12-14',note:'admin correction'}],
  ['budgets',budget,{category_id:category.id,amount:150,month:'2026-12'}],
  ['goals',goal,{name:'Corrected goal',target:400,saved:60}],
 ];
 for(const [type,item,change] of cases){
  const path=base+'/'+type;
  assert.equal((await call(path,'GET',undefined,ownerToken)).status,403);
  assert.equal((await call(path+'/'+item.id,'GET',undefined,ownerToken)).status,403);
  assert.equal((await call(path+'/'+item.id,'PUT',change,ownerToken)).status,403);
  assert.equal((await call(path,'GET',undefined,null)).status,401);
  const listed=await call(path+'?page=1&pageSize=100','GET',undefined,admin);
  assert.equal(listed.status,200);
  assert.ok(listed.data.items.some(row=>row.id===item.id));
  assert.equal((await call(path+'/'+item.id,'GET',undefined,admin)).data.user_id,ownerId);
  const changed=await call(path+'/'+item.id,'PUT',change,admin);
  assert.equal(changed.status,200);
  assert.equal(changed.data.user_id,ownerId);
  assert.equal((await call('/'+type+'/'+item.id,'GET',undefined,ownerToken)).status,200);
  assert.equal((await call('/'+type+'/'+item.id,'GET',undefined,admin)).status,404);
  assert.equal((await call('/admin/users/'+userId+'/'+type+'/'+item.id,'GET',undefined,admin)).status,404);
  assert.equal((await call('/admin/users/'+userId+'/'+type+'/'+item.id,'PUT',change,admin)).status,404);
  assert.equal((await call(path,'POST',change,admin)).status,404);
  assert.equal((await call('/admin/users/'+userId+'/'+type+'/'+item.id,'DELETE',undefined,admin)).status,404);
  assert.equal((await call(path+'/'+item.id,'DELETE',undefined,ownerToken)).status,403);
 }
 assert.equal((await call(base+'/budgets/'+budget.id,'GET',undefined,admin)).data.spent_cents,1200);
 assert.equal((await call(base+'/transactions?month=2026-13','GET',undefined,admin)).status,400);
 assert.equal((await call(base+'/goals?page=0','GET',undefined,admin)).status,400);
 assert.equal((await call('/admin/users/999999/goals','GET',undefined,admin)).status,404);
 assert.equal((await call('/admin/users/999999/goals/1','GET',undefined,admin)).status,404);
 assert.equal((await call('/admin/users/999999/goals/1','PUT',{name:'x',target:1,saved:0},admin)).status,404);
 const count=db.prepare("SELECT COUNT(*) AS n FROM sessions_audit WHERE action LIKE 'admin_record_update:%'").get().n;
 assert.equal(count,4);
});

test('admin totals isolate owners and count each amount once across months',async()=>{
 const before=(await call('/admin/stats','GET',undefined,admin)).data;
 const {user,token:member}=(await call('/auth/register','POST',{name:'Totals Test',email:'totals@example.test',password},null)).data;
 const path='/admin/users/'+user.id+'/totals';
 const read=async url=>(await call(url,'GET',undefined,admin)).data;
 assert.equal((await call(path,'GET',undefined,member)).status,403);
 assert.equal((await call(path,'GET',undefined,null)).status,401);
 assert.equal((await call('/admin/users/999999/totals','GET',undefined,admin)).status,404);
 const expected={transactions:2,income_cents:2755,expense_cents:425,budgets:2,budget_cents:3102,goals:2,target_cents:12000,saved_cents:1025};
 assert.deepEqual(await read(path),Object.fromEntries(Object.keys(expected).map(k=>[k,0])));
 const category_id=(await call('/categories','POST',{name:'Fixture',kind:'expense'},member)).data.id;
 for(const [route,body] of [
 ['transactions',{title:'Pay',kind:'income',amount:27.55,date:'2026-01-02'}],
 ['transactions',{title:'Lunch',kind:'expense',amount:4.25,date:'2026-02-03',category_id}],
 ['budgets',{category_id,month:'2026-01',amount:12.01}],
 ['budgets',{category_id,month:'2026-02',amount:19.01}],
 ['goals',{name:'One',target:100,saved:10.25}],
 ['goals',{name:'Two',target:20,saved:0}]]){
 assert.equal((await call('/'+route,'POST',body,member)).status,201);
 }
 assert.deepEqual(await read(path),expected);
 const after=await read('/admin/stats');
 for(const [key,value] of Object.entries(expected))assert.equal(after[key]-before[key],value,key);
});

test('transaction direction remains stable when a category is removed',async()=>{
 const {data:{token:member}}=await call('/auth/register','POST',{name:'Ledger Test',email:'ledger@example.test',password},null);
 const category={name:'Fares',kind:'expense'};
 const {data:{id}}=await call('/categories','POST',category,member);
 const row={title:'Rail',date:'2026-03-01',amount:9.35,category_id:id,kind:'expense'};
 assert.equal((await call('/transactions','POST',{...row,kind:'income'},member)).status,400);
 const created=await call('/transactions','POST',row,member);
 assert.equal(created.status,201);
 assert.equal((await call('/categories/'+id,'PUT',{...category,kind:'income'},member)).status,409);
 assert.equal((await call('/categories/'+id,'DELETE',undefined,member)).status,204);
 const {data}=await call('/transactions/'+created.data.id,'GET',undefined,member);
 assert.equal(data.category_id,null);
 assert.equal(data.kind,'expense');
 assert.equal(data.amount_cents,935);
 const summary=await call('/summary?month=2026-03','GET',undefined,member);
 assert.equal(summary.data.expense_cents,935);
 assert.equal(summary.data.income_cents,0);
});

test('goal deadlines validate, survive legacy edits and can be cleared',async()=>{
 const goal={name:'Study',saved:1,target:50};
 const create=date=>call('/goals','POST',{...goal,target_date:date},admin);
 assert.equal((await create('2027-02-29')).status,400);
 const {data}=await create('2028-02-29');
 const path='/goals/'+data.id;
 assert.equal(data.target_date,'2028-02-29');
 assert.equal((await call(path,'PUT',goal,admin)).data.target_date,'2028-02-29');
 assert.equal((await call(path,'PUT',{...goal,target_date:null},admin)).data.target_date,null);
});
