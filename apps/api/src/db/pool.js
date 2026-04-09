import dotenv from "dotenv";
import pg from "pg";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const monorepoEnvPath = resolve(__dirname, "../../../../.env");
dotenv.config({ path: monorepoEnvPath });
dotenv.config();

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is missing. Add it to your .env file.");
}

export const pool = new Pool({
  connectionString: DATABASE_URL,
});

export async function ensureSchema() {
  await pool.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto;`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      email VARCHAR(240) NOT NULL UNIQUE,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS ideas (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title TEXT NOT NULL CHECK (length(trim(title)) > 0),
      summary TEXT NOT NULL CHECK (length(trim(summary)) > 0),
      category TEXT NOT NULL DEFAULT 'general' CHECK (length(trim(category)) > 0),
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      raw_text_latest TEXT NOT NULL CHECK (length(trim(raw_text_latest)) > 0),
      refined_text_latest TEXT NOT NULL CHECK (length(trim(refined_text_latest)) > 0),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT ideas_tags_is_array CHECK (jsonb_typeof(tags) = 'array')
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS idea_versions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      idea_id UUID NOT NULL REFERENCES ideas(id) ON DELETE CASCADE,
      version_number INTEGER NOT NULL CHECK (version_number > 0),
      title TEXT NOT NULL CHECK (length(trim(title)) > 0),
      summary TEXT NOT NULL CHECK (length(trim(summary)) > 0),
      category TEXT NOT NULL CHECK (length(trim(category)) > 0),
      tags JSONB NOT NULL DEFAULT '[]'::jsonb,
      raw_text TEXT NOT NULL CHECK (length(trim(raw_text)) > 0),
      refined_text TEXT NOT NULL CHECK (length(trim(refined_text)) > 0),
      saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT idea_versions_idea_version_unique UNIQUE (idea_id, version_number),
      CONSTRAINT idea_versions_tags_is_array CHECK (jsonb_typeof(tags) = 'array')
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS error_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      request_id UUID NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('validation', 'db', 'api', 'llm', 'auth', 'unknown')),
      code TEXT NOT NULL,
      message TEXT NOT NULL,
      details JSONB NOT NULL DEFAULT '{}'::jsonb,
      stack TEXT,
      route TEXT,
      method TEXT,
      http_status INTEGER CHECK (http_status BETWEEN 100 AND 599),
      idea_id UUID REFERENCES ideas(id) ON DELETE SET NULL,
      version_number INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_ideas_updated_at_desc ON ideas (updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_ideas_category ON ideas (category);
    CREATE INDEX IF NOT EXISTS idx_ideas_tags_gin ON ideas USING GIN (tags);
    CREATE INDEX IF NOT EXISTS idx_idea_versions_idea_id_saved_at_desc
      ON idea_versions (idea_id, saved_at DESC);
    CREATE INDEX IF NOT EXISTS idx_error_events_created_at_desc
      ON error_events (created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_error_events_request_id
      ON error_events (request_id);
  `);
}

export async function logErrorEvent(event) {
  const query = `
    INSERT INTO error_events (
      request_id, source, code, message, details, stack, route, method, http_status, idea_id, version_number
    ) VALUES (
      $1::uuid, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10::uuid, $11
    );
  `;

  const values = [
    event.request_id,
    event.source,
    event.code,
    event.message,
    JSON.stringify(event.details || {}),
    event.stack || null,
    event.route || null,
    event.method || null,
    event.http_status || null,
    event.idea_id || null,
    event.version_number || null,
  ];

  try {
    await pool.query(query, values);
  } catch (_err) {
    // Do not throw from error logging path.
  }
}
