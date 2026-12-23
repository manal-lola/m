import 'dotenv/config';
import bcrypt from 'bcryptjs';
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDatabase, seedCategories } from './db.js';
import { createApp } from './app.js';
const db=openDatabase();
if(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD){ if(process.env.ADMIN_PASSWORD.length<12 || Buffer.byteLength(process.env.ADMIN_PASSWORD,'utf8')>72) throw new Error('Admin password must be 12+ characters and at most 72 UTF-8 bytes');const email=process.env.ADMIN_EMAIL.toLowerCase().trim();const existing=db.prepare('SELECT id FROM users WHERE email=?').get(email);if(!existing){const r=db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,'admin')").run('Administrator',email,bcrypt.hashSync(process.env.ADMIN_PASSWORD,12));seedCategories(db,r.lastInsertRowid);console.log('Admin account initialized');}}
const api=createApp(db);
if(process.env.NODE_ENV==='production') api.set('trust proxy',1);
const app=express();
app.disable('x-powered-by');
const dist=fileURLToPath(new URL('../../frontend/dist/',import.meta.url));
if(existsSync(dist)) app.use(express.static(dist,{index:'index.html'}));
// Browser deep links use the same protected client-side route guard.
app.get(/^\/(app|admin)(\/[^?#]*)?$/, (req,res) => res.redirect(302, "/#" + req.path));
app.use(api);
app.listen(Number(process.env.PORT||4000),'0.0.0.0',()=>console.log('Moneta listening'));
