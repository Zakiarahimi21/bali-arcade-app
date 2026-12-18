import { z } from "zod";
import { PASSWORD_MAX, PASSWORD_MIN } from "./auth/policy.mjs";

// Shared input rules. Everything that reaches the database goes through one
// of these schemas first.

const noMarkup = (value) => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
const text = (label, min, max) =>
  z
    .string({ required_error: `${label} is required.`, invalid_type_error: `${label} is required.` })
    .trim()
    .min(min, min === 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`)
    .refine(noMarkup, `${label} contains characters that are not allowed.`);
const noControl = (value) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value);
// Short labels (names, titles): no angle brackets at all.
const optionalText = (label, max) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .refine(noMarkup, `${label} contains characters that are not allowed.`)
    .optional()
    .nullable()
    .transform((value) => value || null);
// Free-form prose (reviews, descriptions): "<3" is fine. It is always stored
// as plain text and shown through React, which escapes it.
const optionalProse = (label, max) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters.`)
    .refine(noControl, `${label} contains characters that are not allowed.`)
    .optional()
    .nullable()
    .transform((value) => value || null);

export const emailSchema = z
  .string({ required_error: "Email is required." })
  .trim()
  .toLowerCase()
  .max(100, "Email is too long.")
  .email("Enter a valid email address.");

export const passwordSchema = z
  .string({ required_error: "Password is required." })
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters.`);

const phoneSchema = z
  .string()
  .trim()
  .regex(/^[+0-9()\-.\s]{6,20}$/, "Enter a valid phone number.")
  .optional()
  .nullable()
  .or(z.literal(""))
  .transform((value) => value || null);

export const loginSchema = z.object({
  email: emailSchema,
  // Do not apply the policy at login: old passwords must still work.
  password: z.string().min(1, "Password is required.").max(PASSWORD_MAX),
});

export const signupSchema = z
  .object({
    role: z.enum(["visitor", "shopkeeper"], { message: "Choose an account type." }),
    fullName: text("Full name", 2, 80),
    email: emailSchema,
    password: passwordSchema,
    phone: phoneSchema,
    businessName: optionalText("Business name", 120),
    storeId: z.number().int().positive().optional().nullable(),
    message: optionalProse("Message", 300),
    // Honeypot: real people never see or fill this field.
    company: z.string().max(0).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.role === "shopkeeper") {
      if (!data.businessName) {
        ctx.addIssue({ code: "custom", path: ["businessName"], message: "Business name is required." });
      }
      if (!data.storeId) {
        ctx.addIssue({ code: "custom", path: ["storeId"], message: "Select the shop you manage." });
      }
    }
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(PASSWORD_MAX),
  newPassword: passwordSchema,
});

export const profileSchema = z.object({
  fullName: text("Full name", 2, 80),
  phone: phoneSchema,
  businessName: optionalText("Business name", 120),
});

// ---- Shops ---------------------------------------------------------------
const httpUrl = z
  .string()
  .trim()
  .max(200, "Website is too long.")
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }, "Enter a full web address starting with https://");

const tagList = (label) =>
  z
    .array(text(label, 1, 40))
    .max(30, `At most 30 ${label.toLowerCase()} entries.`)
    .transform((list) => [...new Set(list.map((item) => item.trim()))]);

// Images are stored as small data URLs. SVG is deliberately not allowed.
const imageSchema = z
  .string()
  .max(450_000, "Image is too large. Use one under 300 KB.")
  .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/, "Use a PNG, JPEG or WebP image.");

export const SHOP_STATUSES = ["active", "temporarily-closed"];
export const ALL_STATUSES = ["active", "vacant", "under-renovation", "temporarily-closed"];

export const shopProfileSchema = z.object({
  name: text("Shop name", 2, 100),
  category: text("Category", 1, 50),
  status: z.enum(SHOP_STATUSES, { message: "Choose open or temporarily closed." }),
  description: optionalProse("Description", 1500),
  hours: optionalText("Opening hours", 100),
  contactPhone: z
    .string()
    .trim()
    .max(20, "Phone is too long.")
    .regex(/^[+0-9()\-.\s]*$/, "Enter a valid phone number.")
    .optional()
    .nullable()
    .transform((value) => value || null),
  contactEmail: z
    .union([z.literal(""), emailSchema])
    .optional()
    .nullable()
    .transform((value) => value || null),
  website: z
    .union([z.literal(""), httpUrl])
    .optional()
    .nullable()
    .transform((value) => value || null),
  products: tagList("Product").optional().default([]),
  brands: tagList("Brand").optional().default([]),
  // undefined = keep, null/"" = remove, data URL = replace
  image: z
    .union([imageSchema, z.literal(""), z.null()])
    .optional(),
});

export const promotionSchema = z
  .object({
    title: text("Title", 3, 100),
    description: optionalProse("Description", 500),
    discountLabel: optionalText("Discount label", 40),
    startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a start date."),
    endsOn: z
      .union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose an end date.")])
      .optional()
      .nullable()
      .transform((value) => value || null),
    isActive: z.boolean().default(true),
  })
  .refine((data) => !data.endsOn || data.endsOn >= data.startsOn, {
    path: ["endsOn"],
    message: "End date must be on or after the start date.",
  });

export const reviewSchema = z.object({
  rating: z.number().int().min(1, "Choose a rating.").max(5, "Choose a rating."),
  comment: optionalProse("Review", 1000),
});

export const replySchema = z.object({
  reply: z
    .string({ required_error: "Reply is required." })
    .trim()
    .min(1, "Reply is required.")
    .max(600, "Reply must be at most 600 characters.")
    .refine(noControl, "Reply contains characters that are not allowed."),
});

export const claimSchema = z.object({
  storeId: z.number({ required_error: "Select a shop." }).int().positive(),
  message: optionalProse("Message", 300),
});

// ---- Admin ---------------------------------------------------------------
export const adminStoreSchema = z.object({
  name: text("Name", 1, 100).optional(),
  category: text("Category", 1, 50).optional(),
  status: z.enum(ALL_STATUSES).optional(),
  ownerId: z.number().int().positive().nullable().optional(),
});

export const adminUserSchema = z.object({
  status: z.enum(["active", "suspended"]),
});

export const claimDecisionSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: optionalProse("Note", 300),
});
