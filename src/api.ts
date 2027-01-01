import type { IncomingMessage, ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { readBook } from "./pricing.js";
import { calculate } from "./math.js";

export interface Storage {
  savePhoto(image: Buffer): string | Promise<string>;
  removePhoto(id: string): void | Promise<void>;
  receive(
    key: string,
    payload: object,
    photos: string[],
  ): Promise<Receipt> | Receipt;
}
export type Receipt = { leadId?: string; replay?: boolean; error?: string };

const paths = new Set<string>(
  JSON.parse(readFileSync("content/routes.json", "utf8")).map(
    (r: { path: string }) => r.path,
  ),
);

const clean = (max: number) =>
  z
    .string()
    .transform((s) => s.replaceAll("\u0000", "").trim())
    .pipe(z.string().max(max));

const territory = z
  .object({
    status: z.enum(["draft", "approved"]),
    cities: z.record(z.string(), z.array(z.string().regex(/^\d{5}$/))),
  })
  .parse(JSON.parse(readFileSync("content/coverage.json", "utf8")));

export function coverage(zip: string) {
  const names = Object.keys(territory.cities).filter((city) =>
    territory.cities[city].includes(zip),
  );
  if (names.length > 1)
    return {
      status: "shared",
      message:
        names.join(" and ") + " share this ZIP. Ask us to check the street.",
    };
  if (names.length)
    return {
      status: territory.status === "approved" ? "covered" : "candidate",
      city: names[0],
      message:
        names[0] +
        " is on our area list. We’ll check your address and availability separately.",
    };
  if (!zip.startsWith("92"))
    return {
      status: "outside",
      message:
        "This ZIP looks outside North County. You can still request an address check.",
    };
  return {
    status: "review",
    message: "We need to check this ZIP. Include the city with your request.",
  };
}

const isValidPhone = (p: string) =>
  p.length > 0 &&
  /^(?:1)?\d{10}$/.test(p.replace(/\D/g, "")) &&
  /^[+\d() .-]+$/.test(p);

const emailCheck = z.email().max(254);

const serviceOption = z.enum([
  "Interior",
  "Exterior",
  "Cabinets",
  "Staining",
  "Repairs",
  "Other / not sure",
  "Other or unsure",
]);

const lead = z
  .strictObject({
    idempotencyKey: z.uuid(),
    kind: z.enum(["estimate", "callback"]).optional(),
    name: clean(100).refine((s) => s.length >= 1),
    contactMethod: z.enum(["phone", "email"]).optional(),
    preference: z.enum(["phone", "email"]).optional(),
    phone: clean(35).optional().default(""),
    email: clean(254).optional().default(""),
    property: z
      .enum(["home", "condo", "office", "community", "unsure"])
      .optional()
      .default("unsure"),
    services: z.array(serviceOption).max(6).optional().default([]),
    location: clean(120).optional().default(""),
    scope: clean(250).optional().default(""),
    notes: clean(2000).optional().default(""),
    timeline: clean(90).optional().default(""),
    city: clean(100).optional().default(""),
    zip: z
      .union([z.string().regex(/^\d{5}$/), z.literal("")])
      .optional()
      .default(""),
    street: clean(180).optional().default(""),
    request: z
      .enum(["callback", "visit", "coverage"])
      .optional()
      .default("callback"),
    preferredTime: clean(100).optional().default(""),
    photos: z.array(z.uuid()).max(8).optional().default([]),
    source: z.string().refine((s) => paths.has(s)),
    website: z.literal(""),
    service: clean(65)
      .refine((s) => !s || paths.has("/services/" + s + "/"))
      .optional()
      .default(""),
    consent: z.literal(true),
    quick: z.boolean().optional(),
    measurementJoinRef: z.uuid().optional(),
    plan: z
      .strictObject({
        kind: clean(30),
        inputs: z
          .record(clean(60), clean(60))
          .refine((obj) => Object.keys(obj).length <= 20),
        version: clean(50).optional(),
      })
      .optional(),
  })
  .superRefine((v, ctx) => {
    if (v.contactMethod && v.preference && v.contactMethod !== v.preference) {
      ctx.addIssue({ code: "custom", path: ["contactMethod"] });
      return;
    }
    const kind = v.kind ?? (v.quick ? "callback" : "estimate");
    const method =
      v.contactMethod ??
      v.preference ??
      (kind === "callback" ? "phone" : v.phone ? "phone" : "email");

    if (method === "phone") {
      if (!isValidPhone(v.phone)) {
        ctx.addIssue({ code: "custom", path: ["phone"] });
      }
    } else if (!emailCheck.safeParse(v.email).success) {
      ctx.addIssue({ code: "custom", path: ["email"] });
    }

    if (kind === "estimate" && v.services.length < 1) {
      ctx.addIssue({ code: "custom", path: ["services"] });
    }

    if (v.request === "visit" && !v.street) {
      ctx.addIssue({ code: "custom", path: ["street"] });
    }
  });

// shortcut: in-memory per-process limiter, configure Vercel WAF rate limiting before production scale
const limits = new Map<string, { count: number; until: number }>();
function limited(ip: string, max = 40) {
  const now = Date.now();
  if (limits.size > 500) {
    for (const [k, v] of limits) if (v.until <= now) limits.delete(k);
  }
  if (limits.size >= 2000) {
    const oldest = limits.keys().next().value;
    if (oldest !== undefined) limits.delete(oldest);
  }
  const key = `${max}:${ip}`;
  const counter = limits.get(key);
  if (counter && counter.until > now) return ++counter.count > max;
  limits.delete(key);
  limits.set(key, { count: 1, until: now + 60000 });
  return false;
}

class InputError extends Error {}
async function bytes(req: IncomingMessage, limit: number) {
  if (Number(req.headers["content-length"]) > limit) throw new InputError();
  let size = 0;
  const chunks: Buffer[] = [];
  const timer = setTimeout(() => req.destroy(new InputError()), 30000);
  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) throw new InputError();
      chunks.push(chunk);
    }
  } finally {
    clearTimeout(timer);
  }
  return Buffer.concat(chunks);
}

const mediaType = (header?: string) =>
  (header || "")
    .split(";")[0]
    .trim()
    .toLowerCase()
    .replace("image/jpg", "image/jpeg");

export async function api(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  storage?: Storage,
  clientIp?: string,
) {
  const respond = (
    status: number,
    data: unknown,
    extra?: Record<string, string>,
  ) => {
    res
      .writeHead(status, { "Content-Type": "application/json", ...extra })
      .end(JSON.stringify(data));
  };
  const fail = (code: number, error: string, extra?: Record<string, string>) =>
    respond(code, { error }, extra);

  const path = url.pathname;
  const ip = clientIp || req.socket.remoteAddress || "unknown";

  if (req.method === "HEAD") {
    if (limited(ip, 180)) {
      return res.writeHead(429, { "Retry-After": "60" }).end();
    }
    return res
      .writeHead(
        path === "/api/pricing" || path === "/api/coverage" ? 200 : 405,
      )
      .end();
  }
  if (req.method === "GET") {
    if (limited(ip, 180))
      return fail(429, "Too many attempts. Wait one minute and try again.", {
        "Retry-After": "60",
      });
    if (path === "/api/pricing")
      return respond(200, readBook() || { status: "unavailable" });
    if (path === "/api/coverage") {
      const zip = url.searchParams.get("zip")?.trim() || "";
      return /^\d{5}$/.test(zip)
        ? respond(200, coverage(zip))
        : fail(400, "Enter a five-digit ZIP.");
    }
    return fail(404, "Not found");
  }
  if (req.headers.origin !== url.origin || req.headers["x-wp-form"] !== "1")
    return fail(403, "Use the form on this site.");
  if (!storage)
    return fail(503, "Please email info@wppaint.com or call (760) 421-3216.");
  if (limited(ip))
    return fail(429, "Too many attempts. Wait one minute and try again.", {
      "Retry-After": "60",
    });

  try {
    if (req.method === "POST" && path === "/api/photos") {
      const kind = mediaType(req.headers["content-type"]);
      if (!["image/jpeg", "image/webp", "image/png"].includes(kind))
        return fail(400, "Choose a JPEG, PNG or WebP image.");
      const raw = await bytes(req, 4 * 1024 * 1024);
      let image: Buffer;
      try {
        const { default: sharp } = await import("sharp");
        const decoder = sharp(raw, {
          limitInputPixels: 35000000,
          failOn: "warning",
        });
        const info = await decoder.metadata();
        if ("image/" + info.format !== kind || (info.pages || 1) > 1)
          throw Error();
        image = await decoder
          .rotate()
          .resize(2200, 2200, { fit: "inside", withoutEnlargement: true })
          .webp({ quality: 84 })
          .toBuffer();
      } catch {
        return fail(
          400,
          "Unable to read this photo. Try another JPEG, PNG or WebP.",
        );
      }
      return respond(201, { photoId: await storage.savePhoto(image) });
    }
    if (mediaType(req.headers["content-type"]) !== "application/json")
      return fail(415, "Use JSON.");
    const data = JSON.parse((await bytes(req, 32000)).toString("utf8"));
    if (req.method === "DELETE" && path === "/api/photos") {
      if (!z.uuid().safeParse(data?.photoId).success)
        return fail(400, "Invalid photo.");
      await storage.removePhoto(data.photoId);
      return respond(200, { removed: true });
    }
    if (req.method !== "POST" || path !== "/api/estimates")
      return fail(404, "Not found");
    const result = lead.safeParse(data);
    if (!result.success)
      return fail(
        400,
        "Check the required fields and use a valid US phone number or email.",
      );
    const {
      idempotencyKey,
      website: _website,
      preference,
      contactMethod,
      ...rest
    } = result.data;
    const kind = rest.kind ?? (rest.quick ? "callback" : "estimate");
    const method =
      contactMethod ??
      preference ??
      (kind === "callback" ? "phone" : rest.phone ? "phone" : "email");

    const normalizedPhone =
      method === "phone" ? "+1" + rest.phone.replace(/\D/g, "").slice(-10) : "";
    const normalizedEmail = method === "email" ? rest.email.toLowerCase() : "";

    const normalizedServices = [
      ...new Set(
        rest.services.map((s) =>
          s === "Other or unsure" ? "Other / not sure" : s,
        ),
      ),
    ];

    let city = rest.city;
    let zip = rest.zip;
    let location = rest.location;
    if (location && (!zip || !city)) {
      const zipMatch = location.match(/\b(\d{5})\b/);
      if (!zip && zipMatch) zip = zipMatch[1];
      if (!city) {
        const stripped = location
          .replace(/\b\d{5}\b/, "")
          .replace(/[,]+$/g, "")
          .trim();
        if (stripped) city = stripped.slice(0, 100);
      }
    } else if (!location && (city || zip)) {
      location = [city, zip].filter(Boolean).join(" ").slice(0, 120);
    }

    let calculation;
    if (rest.plan) {
      const book = readBook();
      const { kind: planKind, inputs, version } = rest.plan;
      if (kind === "callback") return fail(400, "Review the request details.");
      try {
        calculation = calculate(
          planKind,
          inputs,
          version && version === book?.version ? book : undefined,
        );
      } catch {
        return fail(400, "Recheck your planning selections.");
      }
    }

    const payload = {
      ...rest,
      kind,
      quick: kind === "callback",
      contactMethod: method,
      phone: normalizedPhone,
      email: normalizedEmail,
      services: normalizedServices,
      location,
      city,
      zip,
    };

    const record = await storage.receive(
      idempotencyKey,
      {
        ...payload,
        calculation,
        consentVersion: "inquiry-v1",
        consentScope: "contact about this request",
      },
      [...new Set(payload.photos)],
    );
    if (record.error === "photo")
      return fail(400, "An attachment expired. Remove it or upload it again.");
    if (record.error)
      return fail(
        409,
        "A different request with this reference was already saved. Call to check before resubmitting.",
      );
    respond(record.replay ? 200 : 201, {
      ...record,
      status: "received",
      nextStep: "manual_review",
    });
  } catch (e) {
    if (e instanceof InputError || e instanceof SyntaxError)
      return fail(400, "Check the upload size or form data.");
    fail(503, "Unable to save right now. Keep this page open and retry.");
  }
}
