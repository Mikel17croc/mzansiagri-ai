import { z } from "zod";

export const passwordSchema = z.string().min(8, "At least 8 characters").regex(/[A-Za-z]/, "Include a letter").regex(/[0-9]/, "Include a number");

/** South African mobile/landline: 0XXXXXXXXX or +27XXXXXXXXX (spaces allowed). */
export const phoneSchema = z.string().trim().refine((v) => v === "" || /^(\+27|0)\d{9}$/.test(v.replace(/[\s-]/g, "")), "Enter a valid South African number, e.g. 082 123 4567");

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  password: passwordSchema,
  phone: phoneSchema,
  farm_name: z.string().trim().max(150).optional().or(z.literal("")),
});
export const loginSchema = z.object({ email: z.string().trim().email("Enter a valid email address"), password: z.string().min(1, "Enter your password") });
export const resetSchema = z.object({ password: passwordSchema, confirm: z.string() }).refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });
