import {createRecordRepository} from '../repositories/records.js';
import {money} from '../validation.js';

export function createRecordService(db){
 const repository=createRecordRepository(db);
 function checkCategory(userId,catId,kind){if(catId==null)return;const cat=repository.get('categories',userId,catId);if(!cat||cat.kind!==kind)throw new Error('Category does not belong to you or type mismatch');}
 function fields(type,owner,d){
  if(type==='transactions'){checkCategory(owner,d.category_id,d.kind);return {category_id:d.category_id??null,title:d.title,amount_cents:money(d.amount),kind:d.kind,date:d.date,note:d.note}}
  if(type==='budgets'){checkCategory(owner,d.category_id,'expense');return {category_id:d.category_id,amount_cents:money(d.amount),month:d.month}}
  if(type==='goals')return {name:d.name,target_date:d.target_date,target_cents:money(d.target),saved_cents:money(d.saved)};
  return {name:d.name,kind:d.kind};
 }
 function detail(type,owner,id){
  const row=repository.get(type,owner,id);if(!row)return null;
  if(type==='transactions'||type==='budgets'){
    row.category=row.category_id?repository.get('categories',owner,row.category_id)?.name??null:null;
    if(type==='budgets')row.spent_cents=db.prepare("SELECT COALESCE(SUM(amount_cents),0) AS total FROM transactions WHERE user_id=? AND category_id=? AND kind='expense' AND substr(date,1,7)=?").get(owner,row.category_id,row.month).total;
  }
  return row;
 }
 return {
  detail,
  create(type,owner,d){const row=repository.create(type,owner,fields(type,owner,d));return detail(type,owner,row.id)},
  update(type,owner,id,d){const old=repository.get(type,owner,id);if(!old)return null;
   if(type==='categories'&&old.kind!==d.kind&&(db.prepare('SELECT 1 FROM transactions WHERE category_id=? LIMIT 1').get(id)||db.prepare('SELECT 1 FROM budgets WHERE category_id=? LIMIT 1').get(id))){const e=new Error('Cannot change type of a category with transactions or budgets');e.httpStatus=409;throw e}
   repository.update(type,owner,id,fields(type,owner,d));return detail(type,owner,id)
  },
  delete:repository.delete,
 };
}
// Optional pagination leaves older clients and full CSV exports compatible.
export function paginate(rows,query){
 if(query.page===undefined&&query.pageSize===undefined)return rows;
 const page=Number(query.page??1),pageSize=Number(query.pageSize??10);
 if(Array.isArray(query.page)||Array.isArray(query.pageSize)||!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger(pageSize)||pageSize<1||pageSize>100){const e=new Error('Invalid pagination. Use page >= 1 and pageSize 1–100.');e.httpStatus=400;throw e;}
 return {items:rows.slice((page-1)*pageSize,page*pageSize),page,pageSize,total:rows.length,totalPages:Math.ceil(rows.length/pageSize)};
}
