// Drizzle's model mapping matches the existing, persistent SQLite schema.
import {sql} from 'drizzle-orm';
import {sqliteTable,integer,text} from 'drizzle-orm/sqlite-core';
const id=()=>integer('id').primaryKey({autoIncrement:true});
const owner=()=>integer('user_id').notNull();
export const categories=sqliteTable('categories',{id:id(),user_id:owner(),name:text('name').notNull(),kind:text('kind').notNull()});
export const transactions=sqliteTable('transactions',{id:id(),user_id:owner(),category_id:integer('category_id'),title:text('title').notNull(),amount_cents:integer('amount_cents').notNull(),kind:text('kind').notNull(),date:text('date').notNull(),note:text('note').notNull(),created_at:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)});
export const budgets=sqliteTable('budgets',{id:id(),user_id:owner(),category_id:integer('category_id').notNull(),amount_cents:integer('amount_cents').notNull(),month:text('month').notNull()});
export const goals=sqliteTable('savings_goals',{id:id(),user_id:owner(),name:text('name').notNull(),target_cents:integer('target_cents').notNull(),target_date:text('target_date'),saved_cents:integer('saved_cents').notNull(),created_at:text('created_at').notNull().default(sql`CURRENT_TIMESTAMP`)});
export const models={categories,transactions,budgets,goals};
