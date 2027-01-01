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
type Receipt = { leadId?: string; replay?: boolean; error?: string };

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

const lead = z
  .strictObject({
    idempotencyKey: z.uuid(),
    name: clean(100).refine((s) => s.length >= 1),
    email: z.union([z.email().max(254), z.literal("")]),
    phone: clean(35).refine(
      (p) =>
        !p ||
        (/^(?:1)?\d{10}$/.test(p.replace(/\D/g, "")) &&
          /^[+\d() .-]+$/.test(p)),
    ),
    preference: z.enum(["email", "phone"]),
    property: z.enum(["home", "condo", "office", "community", "unsure"]),
    services: z
      .array(
        z.enum([
          "Interior",
          "Exterior",
          "Cabinets",
          "Staining",
          "Repairs",
          "Other or unsure",
        ]),
      )
      .min(1)
      .max(6),
    scope: clean(250),
    notes: clean(2000),
    timeline: clean(90),
    city: clean(100),
    zip: z.union([z.string().regex(/^\d{5}$/), z.literal("")]),
    street: clean(180),
    request: z.enum(["callback", "visit", "coverage"]),
    preferredTime: clean(100),
    photos: z.array(z.uuid()).max(8),
    source: z.string().refine((s) => paths.has(s)),
    website: z.literal(""),
    service: clean(65).refine((s) => !s || paths.has("/services/" + s + "/")),
    consent: z.literal(true),
    quick: z.boolean(),
    plan: z
      .strictObject({
        kind: clean(30),
        inputs: z.record(clean(60), clean(60)),
        version: clean(50).optional(),
      })
      .optional(),
  })
  .refine((v) => (v.preference === "email" ? !!v.email : !!v.phone))
  .refine((v) =>
    v.quick
      ? v.request === "callback"
      : !!v.zip && !!v.city && !!v.scope && v.property !== "unsure",
  )
  .refine((v) => v.request !== "visit" || !!v.street);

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
  const respond = (status: number, data: unknown) => {
    res
      .writeHead(status, { "Content-Type": "application/json" })
      .end(JSON.stringify(data));
  };
  const fail = (code: number, error: string) => respond(code, { error });
  const path = url.pathname;
  if (req.method === "HEAD") {
    return res
      .writeHead(
        path === "/api/pricing" || path === "/api/coverage" ? 200 : 405,
      )
      .end();
  }
  const ip = clientIp || req.socket.remoteAddress || "unknown";
  if (req.method === "GET") {
    if (limited(ip, 180))
      return fail(429, "Too many attempts. Wait one minute and try again.");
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
    return fail(429, "Too many attempts. Wait one minute and try again.");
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
    const { idempotencyKey, website, ...payload } = result.data;
    payload.phone = payload.phone
      ? "+1" + payload.phone.replace(/\D/g, "").slice(-10)
      : "";
    let calculation;
    if (payload.plan) {
      const book = readBook();
      const { kind, inputs, version } = payload.plan;
      if (
        payload.quick ||
        (["office", "community"].includes(payload.property) &&
          ["Interior", "Exterior", "Cabinets"].includes(kind))
      )
        return fail(400, "Review the property and project type.");
      try {
        calculation = calculate(
          kind,
          inputs,
          version && version === book?.version ? book : undefined,
        );
      } catch {
        return fail(400, "Recheck your planning selections.");
      }
    }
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
