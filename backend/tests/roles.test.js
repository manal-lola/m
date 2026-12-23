import test from "node:test";
import assert from "node:assert/strict";
import {once} from "node:events";
import {randomBytes} from "node:crypto";
import bcrypt from "bcryptjs";
import {openDatabase, seedCategories} from "../src/db.js";
import {createApp} from "../src/app.js";

test("Role workspaces: isolated demo member and administrator", async t=>{
  const db=openDatabase(":memory:");
  const server=createApp(db,randomBytes(48).toString("hex")).listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));db.close()});
  const base="http://127.0.0.1:"+server.address().port+"/api";
  const memberEmail="demo-user@example.test",adminEmail="demo-admin@example.test";
  const memberPassword=randomBytes(24).toString("base64url"),adminPassword=randomBytes(24).toString("base64url");
  const adminId=Number(db.prepare("INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,'admin')").run("Demo Admin",adminEmail,bcrypt.hashSync(adminPassword,4)).lastInsertRowid);
  seedCategories(db,adminId);
  async function call(path,token,method="GET",body){
    const res=await fetch(base+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    return {status:res.status,data:res.status===204?null:(await res.json()).data};
  }
  async function ok(path,token,method="GET",body,status=200){
    const r=await call(path,token,method,body);assert.equal(r.status,status,method+" "+path);return r.data;
  }
  const login=(email,password)=>ok("/auth/login",null,"POST",{email,password});
  const registered=await ok("/auth/register",null,"POST",{name:"Demo User",email:memberEmail,password:memberPassword,role:"admin"},201);
  const memberId=registered.user.id;
  let memberToken,adminToken;
  const records={member:{},admin:{}};
  const bodies={member:{},admin:{}};
  const types=["categories","transactions","budgets","goals"];
  await t.test("R01 registration cannot request admin role; both account logins return correct role",async()=>{
    const member=await login(memberEmail,memberPassword),admin=await login(adminEmail,adminPassword);
    assert.equal(registered.user.role,"user");assert.equal(member.user.role,"user");assert.equal(admin.user.role,"admin");
    assert.equal(admin.user.id,adminId);
    memberToken=member.token;adminToken=admin.token;
  });
  await t.test("R02 user and admin create, view and edit own four record types",async()=>{
    for(const [role,token,owner] of [["member",memberToken,memberId],["admin",adminToken,adminId]]){
      for(const type of types){
        const c=records[role].categories;
        const body=type==="categories"?{name:role+" category",kind:"expense"}:
          type==="transactions"?{title:role+" payment",date:"2026-12-15",amount:role==="member"?15:90,kind:"expense",category_id:c.id}:
          type==="budgets"?{category_id:c.id,amount:200,month:"2026-12"}:{name:role+" goal",target:500,saved:40,target_date:"2027-12-01"};
        const row=await ok("/"+type,token,"POST",{...body,user_id:owner===memberId?adminId:memberId},201);
        assert.equal(row.user_id,owner);
        assert.equal((await ok("/"+type+"/"+row.id,token)).id,row.id);
        const change=type==="categories"?{name:role+" edited category"}:type==="transactions"?{title:role+" edited payment"}:type==="budgets"?{amount:300}:{saved:80};
        const updated=await ok("/"+type+"/"+row.id,token,"PUT",{...body,...change});
        records[role][type]=updated;bodies[role][type]={...body,...change};
        assert.equal(updated.user_id,owner);
        assert.ok((await ok("/"+type,token)).some(r=>r.id===row.id));
      }
    }
  });
  await t.test("R03 member personal lists and GET/PUT/DELETE cannot cross owners; foreign categories rejected",async()=>{
    for(const type of types){
      assert.ok((await ok("/"+type,memberToken)).every(r=>r.user_id===memberId));
      const path="/"+type+"/"+records.admin[type].id;
      for(const method of ["GET","PUT","DELETE"])assert.equal((await call(path,memberToken,method,method==="PUT"?bodies.admin[type]:undefined)).status,404);
      assert.equal((await ok(path,adminToken)).user_id,adminId);
    }
    for(const type of ["transactions","budgets"])assert.equal((await call("/"+type,memberToken,"POST",{...bodies.member[type],category_id:records.admin.categories.id})).status,400);
  });
  await t.test("R04 member reports and settings use only the authenticated account",async()=>{
    assert.equal((await ok("/summary?month=2026-12",memberToken)).expense_cents,1500);
    assert.equal((await ok("/history?month=2026-12",memberToken)).at(-1).expense_cents,1500);
    assert.equal((await ok("/summary?month=2026-12",adminToken)).expense_cents,9000);
    assert.equal((await ok("/auth/me",memberToken,"PATCH",{name:"Demo User Updated"})).user.name,"Demo User Updated");
    assert.equal((await ok("/auth/me",adminToken)).user.name,"Demo Admin");
  });
  await t.test("R05 all admin pages/APIs reject member with 403; unauthenticated with 401",async()=>{
    const paths=[["/admin/stats","GET"],["/admin/users","GET"],["/admin/users/"+adminId,"GET"],["/admin/users/"+adminId,"PATCH",{role:"user"}],["/admin/activity","GET"],["/admin/users/"+adminId+"/totals","GET"]];
    for(const type of types){
      const root="/admin/users/"+adminId+"/"+type;
      paths.push(["/admin/records/"+type,"GET"],[root,"GET"],[root+"/"+records.admin[type].id,"GET"],[root+"/"+records.admin[type].id,"PUT",bodies.admin[type]],[root+"/"+records.admin[type].id,"DELETE"]);
    }
    for(const [path,method,body] of paths){
      assert.equal((await call(path,memberToken,method,body)).status,403,path);
      assert.equal((await call(path,null,method,body)).status,401,path);
    }
  });
  await t.test("R06 admin stats match totals and all content includes real owners, filter and pagination",async()=>{
    const stats=await ok("/admin/stats",adminToken);
    assert.equal(stats.users,2);assert.equal(stats.active,2);
    assert.equal(stats.categories,22);assert.equal(stats.transactions,2);assert.equal(stats.budgets,2);assert.equal(stats.goals,2);
    assert.equal(stats.expense_cents,10500);
    for(const type of types){
      const list=await ok("/admin/records/"+type,adminToken);
      for(const [id,email] of [[memberId,memberEmail],[adminId,adminEmail]])assert.ok(list.some(r=>r.user_id===id&&r.owner_email===email));
      const filtered=await ok("/admin/records/"+type+"?owner="+memberId+"&page=1&pageSize=1",adminToken);
      assert.equal(filtered.items.length,1);assert.equal(filtered.items[0].user_id,memberId);
    }
    assert.equal((await ok("/admin/records/transactions?search=demo-user",adminToken)).length,1);
    assert.equal((await call("/admin/records/transactions?owner=abc",adminToken)).status,400);
    assert.equal((await call("/admin/records/password_hash",adminToken)).status,404);
  });
  await t.test("R07 admin views/edits member accounts and cannot block or demote self; no credentials exposed",async()=>{
    assert.equal((await ok("/admin/users",adminToken)).length,2);
    const account=await ok("/admin/users/"+memberId,adminToken);
    assert.equal(account.email,memberEmail);assert.ok(!Object.hasOwn(account,"password_hash"));
    const updated=await ok("/admin/users/"+memberId,adminToken,"PATCH",{name:"Demo User Managed"});
    assert.equal(updated.name,"Demo User Managed");
    for(const body of [{active:false},{role:"user"}])assert.equal((await call("/admin/users/"+adminId,adminToken,"PATCH",body)).status,400);
    assert.equal((await ok("/auth/me",adminToken)).user.role,"admin");
  });
  await t.test("R08 admin views, edits and deletes all four member record types; wrong owner rejected",async()=>{
    for(const type of types){
      const row=records.member[type],path="/admin/users/"+memberId+"/"+type+"/"+row.id;
      assert.equal((await ok(path,adminToken)).user_id,memberId);
      const change=type==="categories"?{name:"Managed category"}:type==="transactions"?{title:"Managed payment"}:type==="budgets"?{amount:350}:{saved:95};
      const updated=await ok(path,adminToken,"PUT",{...bodies.member[type],...change});
      assert.equal(updated.user_id,memberId);
      assert.equal((await ok("/"+type+"/"+row.id,memberToken)).id,row.id);
      assert.equal((await call("/admin/users/"+adminId+"/"+type+"/"+row.id,adminToken,"DELETE")).status,404);
    }
    for(const type of ["transactions","budgets","goals","categories"]){
      const path="/admin/users/"+memberId+"/"+type+"/"+records.member[type].id;
      await ok(path,adminToken,"DELETE",undefined,204);
      assert.equal((await call("/"+type+"/"+records.member[type].id,memberToken)).status,404);
      assert.equal((await ok("/"+type+"/"+records.admin[type].id,adminToken)).user_id,adminId);
    }
  });
  await t.test("R09 member creates and deletes own four types independently",async()=>{
    const cat=await ok("/categories",memberToken,"POST",{name:"Delete fixture",kind:"expense"},201);
    const tx=await ok("/transactions",memberToken,"POST",{title:"Fixture",date:"2026-12-15",amount:5,kind:"expense",category_id:cat.id},201);
    const budget=await ok("/budgets",memberToken,"POST",{category_id:cat.id,amount:20,month:"2026-12"},201);
    const goal=await ok("/goals",memberToken,"POST",{name:"Fixture",target:20,saved:0},201);
    for(const [type,row] of [["transactions",tx],["budgets",budget],["goals",goal],["categories",cat]]){
      await ok("/"+type+"/"+row.id,memberToken,"DELETE",undefined,204);
      assert.equal((await call("/"+type+"/"+row.id,memberToken)).status,404);
    }
  });
  await t.test("R10 role changes, block/unblock and revocation enforced server-side",async()=>{
    await ok("/admin/users/"+memberId,adminToken,"PATCH",{role:"admin"});
    assert.equal((await call("/auth/me",memberToken)).status,401);
    memberToken=(await login(memberEmail,memberPassword)).token;
    assert.equal((await call("/admin/stats",memberToken)).status,200);
    await ok("/admin/users/"+memberId,adminToken,"PATCH",{role:"user"});
    assert.equal((await call("/admin/stats",memberToken)).status,401);
    memberToken=(await login(memberEmail,memberPassword)).token;
    assert.equal((await call("/admin/stats",memberToken)).status,403);
    await ok("/admin/users/"+memberId,adminToken,"PATCH",{active:false});
    assert.equal((await call("/auth/me",memberToken)).status,401);
    assert.equal((await call("/auth/login",null,"POST",{email:memberEmail,password:memberPassword})).status,401);
    await ok("/admin/users/"+memberId,adminToken,"PATCH",{active:true});
    memberToken=(await login(memberEmail,memberPassword)).token;
    assert.equal((await call("/auth/me",memberToken)).status,200);
  });
  await t.test("R11 audit shows actor, action, target and timestamp; no failed-action deletion entry",async()=>{
    const audit=await ok("/admin/activity",adminToken);
    assert.ok(audit.every(r=>r.actor_id===adminId && r.actor_name==="Demo Admin" && r.created_at));
    for(const type of types)for(const verb of ["view","update","delete"])assert.ok(audit.some(r=>r.action===`admin_record_${verb}:${type}:${memberId}:${records.member[type].id}`));
    for(const change of ["role=admin","role=user","blocked","unblocked"])assert.ok(audit.some(r=>r.action===`admin_user_update:${memberId}:${change}`));
    assert.equal(audit.filter(r=>r.action.startsWith("admin_record_delete:")).length,4);
    assert.equal((await call("/admin/activity",memberToken)).status,403);
  });
});
