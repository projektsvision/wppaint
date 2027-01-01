import { existsSync, readFileSync, statSync } from "node:fs";
import { z } from "zod";
import type { Book } from "./math.js";
const money = z.number().positive().max(100000);
const rate = z.tuple([money, money]).refine(([a, b]) => b >= a);
const multiplier = z.number().min(1).max(5);
const text = z.string().trim().min(1);
const schema = z.strictObject({
  version: text,
  effective: z.iso.date(),
  currency: z.literal("USD"),
  status: z.enum(["approved", "draft"]),
  approvedBy: z.string().trim(),
  minimum: money,
  fixed: z.number().min(0).max(100000),
  roundTo: money.int(),
  units: text,
  includes: text,
  excludes: text,
  rates: z.strictObject({
    walls: rate,
    ceiling: rate,
    trim: rate,
    exterior: rate,
    doors: rate,
    drawers: rate,
  }),
  multipliers: z.strictObject({
    prep: multiplier,
    access: multiplier,
    stucco: multiplier,
    detail: multiplier,
    spray: multiplier,
  }),
});
let cached: { key: string; mtime: number; book: Book } | undefined;

export function readBook(): Book | undefined {
  if (process.env.WP_PRICES === "off") return;
  try {
    const preview =
      process.env.NODE_ENV !== "production" &&
      process.env.WP_PRICES === "preview";
    const filePath = preview
      ? "scripts/fixtures/pricing.json"
      : "content/pricing.json";
    let book: Book;
    if (process.env.WP_PRICE_BOOK) {
      book = schema.parse(JSON.parse(process.env.WP_PRICE_BOOK));
    } else {
      if (!existsSync(filePath)) return;
      const mtime = statSync(filePath).mtimeMs;
      if (cached && cached.key === filePath && cached.mtime === mtime) {
        book = cached.book;
      } else {
        book = schema.parse(JSON.parse(readFileSync(filePath, "utf8")));
        cached = { key: filePath, mtime, book };
      }
    }
    if (book.status === "approved")
      return book.approvedBy &&
        book.effective <= new Date().toISOString().slice(0, 10)
        ? book
        : undefined;
    if (preview) return book;
  } catch {
    return;
  }
}
