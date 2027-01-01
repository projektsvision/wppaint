import { db, expirePhotos } from "./store.js";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const folder = process.env.WP_DATA || ".private";
const [cmd, id] = process.argv.slice(2);
expirePhotos();
if (cmd === "list")
  console.table(
    db
      .prepare(
        "SELECT id,created,status FROM leads ORDER BY created DESC LIMIT 100",
      )
      .all(),
  );
else if (cmd === "show" && id && /^[0-9a-f-]{36}$/.test(id)) {
  const row = db
    .prepare("SELECT id,created,status,payload FROM leads WHERE id=?")
    .get(id);
  if (!row) throw Error("Unknown reference");
  console.log(
    JSON.stringify(
      { ...row, payload: JSON.parse(String(row.payload)) },
      null,
      2,
    ),
  );
} else if (cmd === "photo" && id && /^[0-9a-f-]{36}$/.test(id)) {
  const row = db
    .prepare("SELECT image FROM photos WHERE id=? AND lead IS NOT NULL")
    .get(id);
  if (!row) throw Error("Unknown attachment");
  writeFileSync(join(folder, id + ".webp"), row.image as Uint8Array, {
    flag: "wx",
    mode: 0o600,
  });
} else console.log("Use list, show <lead ID> or photo <photo ID>.");
