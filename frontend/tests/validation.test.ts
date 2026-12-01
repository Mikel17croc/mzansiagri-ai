import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema, resetSchema } from "@/utils/validation";

const ok = { full_name: "Thandi Nkosi", email: "t@farm.co.za", password: "goats2026", phone: "082 123 4567", farm_name: "" };

describe("auth validation", () => {
  it("accepts a valid registration", () => { expect(registerSchema.safeParse(ok).success).toBe(true); });
  it("rejects weak passwords", () => {
    expect(registerSchema.safeParse({ ...ok, password: "short1" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...ok, password: "nodigitshere" }).success).toBe(false);
  });
  it("rejects bad email and bad SA phone, allows empty phone", () => {
    expect(registerSchema.safeParse({ ...ok, email: "nope" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...ok, phone: "12345" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...ok, phone: "" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...ok, phone: "+27821234567" }).success).toBe(true);
  });
  it("login requires both fields", () => { expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false); });
  it("reset requires matching passwords", () => {
    expect(resetSchema.safeParse({ password: "abcdefg1", confirm: "abcdefg2" }).success).toBe(false);
    expect(resetSchema.safeParse({ password: "abcdefg1", confirm: "abcdefg1" }).success).toBe(true);
  });
});
