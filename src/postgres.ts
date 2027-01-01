import { randomUUID } from "node:crypto";
import pg from "pg";
import type { Storage } from "./api.js";

export interface PostgresStore extends Storage {
  markDelivered(leadId: string): Promise<void>;
  markDeliveryFailed(leadId: string): Promise<void>;
}

function createStore(connectionString: string): PostgresStore {
  const pool = new pg.Pool({
    connectionString,
    max: 3,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 5000,
    allowExitOnIdle: true,
  });
  pool.on("error", () =>
    console.warn("A database connection closed unexpectedly."),
  );
  return {
    async savePhoto(image) {
      const id = randomUUID();
      await pool.query(
        "DELETE FROM wp_photos WHERE lead IS NULL AND expires<=now()",
      );
      await pool.query(
        "INSERT INTO wp_photos (id,expires,image) VALUES ($1,now()+interval '1 hour',$2)",
        [id, image],
      );
      return id;
    },
    async removePhoto(id) {
      await pool.query("DELETE FROM wp_photos WHERE id=$1 AND lead IS NULL", [
        id,
      ]);
    },
    async receive(key, payload, photos) {
      const client = await pool.connect();
      const id = randomUUID();
      let releaseErr: Error | undefined;
      try {
        await client.query("BEGIN");
        const data = JSON.stringify(payload);
        const result = await client.query(
          "INSERT INTO wp_leads (id,submission_key,payload) VALUES ($1,$2,$3) ON CONFLICT (submission_key) DO NOTHING",
          [id, key, data],
        );
        if (!result.rowCount) {
          const {
            rows: [previous],
          } = await client.query(
            "SELECT id,payload=$2::jsonb AS same FROM wp_leads WHERE submission_key=$1",
            [key, data],
          );
          await client.query("COMMIT");
          return previous?.same
            ? { leadId: previous.id, replay: true }
            : { error: "changed" };
        }
        if (photos.length) {
          const attached = await client.query(
            "UPDATE wp_photos SET lead=$1,expires=NULL WHERE id=ANY($2::uuid[]) AND lead IS NULL AND expires>now()",
            [id, photos],
          );
          if (attached.rowCount !== photos.length) {
            await client.query("ROLLBACK");
            return { error: "photo" };
          }
        }
        await client.query("INSERT INTO wp_outbox(lead) VALUES ($1)", [id]);
        await client.query("COMMIT");
        return { leadId: id, replay: false };
      } catch (e) {
        releaseErr =
          e instanceof Error ? e : Error("Database transaction failed");
        try {
          await client.query("ROLLBACK");
        } catch {}
        throw e;
      } finally {
        client.release(releaseErr);
      }
    },
    async markDelivered(leadId) {
      await pool.query(
        "UPDATE wp_outbox SET delivered=now() WHERE lead=$1 AND delivered IS NULL",
        [leadId],
      );
    },
    async markDeliveryFailed(leadId) {
      await pool.query(
        "UPDATE wp_outbox SET attempts=attempts+1, next_attempt=now()+interval '1 minute' WHERE lead=$1 AND delivered IS NULL",
        [leadId],
      );
    },
  };
}

export const postgres: PostgresStore | undefined = process.env.WP_DATABASE_URL
  ? createStore(process.env.WP_DATABASE_URL)
  : undefined;
