import { z } from "zod";
import {
  validMoney,
  validMonth,
  validPassword,
  validDate,
} from "./validation.js";
export const credentials = z.object({
  email: z
    .string()
    .email()
    .max(100)
    .transform((s) => s.toLowerCase().trim()),
  remember: z.boolean().optional().default(false),
  password: z
    .string()
    .refine(
      validPassword,
      "Password must be at least 8 characters and at most 72 UTF-8 bytes",
    ),
});
const categorySchema = z.object({
  name: z.string().trim().min(2).max(40),
  kind: z.enum(["income", "expense"]),
});
const transactionSchema = z.object({
  title: z.string().trim().min(1).max(100),
  amount: z
    .number()
    .refine(
      validMoney,
      "Enter a positive amount with up to two decimal places",
    ),
  kind: z.enum(["income", "expense"]),
  category_id: z.number().int().positive().nullable().optional(),
  date: z.string().refine(validDate, "Invalid date"),
  note: z.string().max(500).default(""),
});
const budgetSchema = z.object({
  category_id: z.number().int().positive(),
  amount: z
    .number()
    .refine(
      validMoney,
      "Enter a positive amount with up to two decimal places",
    ),
  month: z.string().refine(validMonth, "Invalid month"),
});
const goalSchema = z.object({
  name: z.string().trim().min(1).max(100),
  target_date: z.string().refine(validDate,"Invalid target date").nullable().optional(),
  target: z.number().refine(validMoney, "Invalid target"),
  saved: z
    .number()
    .refine((v) => v === 0 || validMoney(v), "Invalid saved amount"),
});
export const recordSchemas = {
  categories: categorySchema,
  transactions: transactionSchema,
  budgets: budgetSchema,
  goals: goalSchema,
};
