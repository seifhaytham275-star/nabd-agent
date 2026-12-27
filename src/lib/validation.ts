import { z } from "zod";
export const chatSchema = z.object({ message: z.string().trim().min(1).max(8000), language: z.enum(["en", "ar"]).optional() });
export const approvalSchema = z.object({ id: z.string().uuid(), decision: z.enum(["approved", "rejected"]) });
export const taskSchema = z.object({ title: z.string().trim().min(1).max(240) });
