import test from "node:test";
import assert from "node:assert/strict";
import {homeFor,workspaceRoute} from "../src/utils/routes.js";

test("R12 normal login lands in personal overview; admin login lands in admin overview",()=>{
  assert.equal(homeFor("user"),"#/app/overview");
  assert.equal(homeFor("admin"),"#/admin/overview");
});
test("R13 member admin addresses, including legacy route, canonicalize to personal overview",()=>{
  for(const hash of ["#/admin","#/admin/users","#/admin/content","#/admin/activity","#/app/admin","#/admin/settings"])assert.deepEqual(workspaceRoute("user",hash),{mode:"personal",page:"overview",hash:"#/app/overview"});
});
test("R14 admin workspace routes and explicit personal workspace are separate",()=>{
  for(const page of ["overview","users","content","activity","settings"])assert.equal(workspaceRoute("admin","#/admin/"+page).page,page);
  assert.equal(workspaceRoute("admin","#/app/admin").hash,"#/admin/overview");
  assert.equal(workspaceRoute("admin","#/app/overview").mode,"personal");
});
