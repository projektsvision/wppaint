import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
const folder = process.env.WP_DATA || ".private";
mkdirSync(folder, { recursive: true, mode: 0o700 });
export const db = new DatabaseSync(join(folder, "inquiries.sqlite"));
if (Number(db.prepare("PRAGMA user_version").get()?.user_version) > 1)
  throw Error("Database version is newer than this build");
db.exec(`PRAGMA foreign_keys=ON;
PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS leads(
 id TEXT PRIMARY KEY, created TEXT NOT NULL, status TEXT NOT NULL, key TEXT UNIQUE NOT NULL, payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS photos(
 id TEXT PRIMARY KEY, expires INTEGER, lead TEXT REFERENCES leads(id) ON DELETE CASCADE, image BLOB NOT NULL);
CREATE INDEX IF NOT EXISTS photos_expiry ON photos(expires) WHERE lead IS NULL;
CREATE TABLE IF NOT EXISTS outbox(
 lead TEXT PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE, attempts INTEGER DEFAULT 0, delivered TEXT, next INTEGER DEFAULT 0);
PRAGMA user_version=1;`);
export function expirePhotos() {
  db.prepare("DELETE FROM photos WHERE lead IS NULL AND expires<=?").run(
    Date.now(),
  );
}
export function removePhoto(id: string) {
  db.prepare("DELETE FROM photos WHERE id=? AND lead IS NULL").run(id);
}
export function savePhoto(image: Buffer) {
  expirePhotos();
  const id = randomUUID();
  db.prepare("INSERT INTO photos(id,expires,image) VALUES(?,?,?)").run(
    id,
    Date.now() + 3600000,
    image,
  );
  return id;
}
export function receive(key: string, payload: object, photos: string[]) {
  const encoded = JSON.stringify(payload);
  db.exec("BEGIN IMMEDIATE");
  try {
    const previous = db
      .prepare("SELECT id,payload FROM leads WHERE key=?")
      .get(key);
    if (previous) {
      db.exec("COMMIT");
      return previous.payload === encoded
        ? { leadId: String(previous.id), replay: true }
        : { error: "changed" };
    }
    const id = randomUUID();
    db.prepare("INSERT INTO leads VALUES(?,?,?,?,?)").run(
      id,
      new Date().toISOString(),
      "new",
      key,
      encoded,
    );
    const attach = db.prepare(
      "UPDATE photos SET lead=?,expires=NULL WHERE id=? AND lead IS NULL AND expires>?",
    );
    for (const photo of photos) {
      if (attach.run(id, photo, Date.now()).changes !== 1) {
        db.exec("ROLLBACK");
        return { error: "photo" };
      }
    }
    db.prepare("INSERT INTO outbox(lead) VALUES(?)").run(id);
    db.exec("COMMIT");
    return { leadId: id, replay: false };
  } catch (e) {
    try {
      db.exec("ROLLBACK");
    } catch {}
    throw e;
  }
}
export async function deliver(
  send: (id: string, payload: unknown) => Promise<void>,
) {
  const rows = db
    .prepare(
      "SELECT lead,attempts,payload FROM outbox JOIN leads ON lead=id WHERE delivered IS NULL AND next<=? LIMIT 50",
    )
    .all(Date.now());
  for (const row of rows) {
    const id = String(row.lead);
    if (
      !db
        .prepare(
          "UPDATE outbox SET next=? WHERE lead=? AND delivered IS NULL AND next<=?",
        )
        .run(Date.now() + 300000, id, Date.now()).changes
    )
      continue;
    try {
      await send(id, JSON.parse(String(row.payload)));
      db.prepare("UPDATE outbox SET delivered=? WHERE lead=?").run(
        new Date().toISOString(),
        id,
      );
    } catch {
      db.prepare(
        "UPDATE outbox SET attempts=attempts+1,next=? WHERE lead=?",
      ).run(
        Date.now() + Math.min(3600000, 30000 * 2 ** Number(row.attempts)),
        id,
      );
    }
  }
}
