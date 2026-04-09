import { pool } from "../db/pool.js";

function mapIdeaRow(row) {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    category: row.category,
    tags: Array.isArray(row.tags) ? row.tags : [],
    raw_text_latest: row.raw_text_latest,
    refined_text_latest: row.refined_text_latest,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapIdeaListRow(row) {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    category: row.category,
    tags: Array.isArray(row.tags) ? row.tags : [],
    updated_at: row.updated_at,
    created_at: row.created_at,
  };
}

export async function listIdeas({ q = "", category = "", tag = "", limit = 20, offset = 0 }) {
  const clauses = [];
  const values = [];

  if (q.trim()) {
    values.push(`%${q.trim()}%`);
    const idx = values.length;
    clauses.push(`(title ILIKE $${idx} OR summary ILIKE $${idx} OR refined_text_latest ILIKE $${idx})`);
  }

  if (category.trim()) {
    values.push(category.trim());
    clauses.push(`category = $${values.length}`);
  }

  if (tag.trim()) {
    values.push(JSON.stringify([tag.trim().toLowerCase()]));
    clauses.push(`tags @> $${values.length}::jsonb`);
  }

  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  values.push(limit);
  values.push(offset);

  const query = `
    SELECT id, title, summary, category, tags, created_at, updated_at
    FROM ideas
    ${where}
    ORDER BY updated_at DESC
    LIMIT $${values.length - 1}
    OFFSET $${values.length};
  `;

  const result = await pool.query(query, values);
  return result.rows.map(mapIdeaListRow);
}

export async function getIdeaById(ideaId) {
  const result = await pool.query(
    `
      SELECT id, title, summary, category, tags, raw_text_latest, refined_text_latest, created_at, updated_at
      FROM ideas
      WHERE id = $1
      LIMIT 1;
    `,
    [ideaId]
  );

  if (result.rowCount === 0) {
    return null;
  }

  return mapIdeaRow(result.rows[0]);
}

export async function deleteIdeaById(ideaId) {
  const result = await pool.query(
    `
      DELETE FROM ideas
      WHERE id = $1
      RETURNING id;
    `,
    [ideaId]
  );

  if (result.rowCount === 0) {
    return null;
  }

  return { id: result.rows[0].id };
}

export async function createIdeaWithVersion(payload) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const insertIdeaQuery = `
      INSERT INTO ideas (title, summary, category, tags, raw_text_latest, refined_text_latest)
      VALUES ($1, $2, $3, $4::jsonb, $5, $6)
      RETURNING id, title, summary, category, tags, raw_text_latest, refined_text_latest, created_at, updated_at;
    `;
    const insertIdeaValues = [
      payload.title,
      payload.summary,
      payload.category,
      JSON.stringify(payload.tags),
      payload.raw_text,
      payload.refined_text,
    ];
    const ideaResult = await client.query(insertIdeaQuery, insertIdeaValues);
    const idea = ideaResult.rows[0];

    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1::text));`, [idea.id]);

    const versionNumberQuery = `
      SELECT COALESCE(MAX(version_number), 0) + 1 AS next_version
      FROM idea_versions
      WHERE idea_id = $1;
    `;
    const versionNumberResult = await client.query(versionNumberQuery, [idea.id]);
    const versionNumber = Number(versionNumberResult.rows[0].next_version);

    const insertVersionQuery = `
      INSERT INTO idea_versions (idea_id, version_number, title, summary, category, tags, raw_text, refined_text)
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8);
    `;
    const insertVersionValues = [
      idea.id,
      versionNumber,
      payload.title,
      payload.summary,
      payload.category,
      JSON.stringify(payload.tags),
      payload.raw_text,
      payload.refined_text,
    ];
    await client.query(insertVersionQuery, insertVersionValues);

    await client.query("COMMIT");
    return {
      idea: mapIdeaRow(idea),
      version_number: versionNumber,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function updateIdeaWithVersion(ideaId, payload) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existing = await client.query(`SELECT id FROM ideas WHERE id = $1 FOR UPDATE`, [ideaId]);
    if (existing.rowCount === 0) {
      await client.query("ROLLBACK");
      return null;
    }

    const updateIdeaQuery = `
      UPDATE ideas
      SET title = $2,
          summary = $3,
          category = $4,
          tags = $5::jsonb,
          raw_text_latest = $6,
          refined_text_latest = $7,
          updated_at = now()
      WHERE id = $1
      RETURNING id, title, summary, category, tags, raw_text_latest, refined_text_latest, created_at, updated_at;
    `;
    const updateIdeaValues = [
      ideaId,
      payload.title,
      payload.summary,
      payload.category,
      JSON.stringify(payload.tags),
      payload.raw_text,
      payload.refined_text,
    ];
    const updatedResult = await client.query(updateIdeaQuery, updateIdeaValues);
    const idea = updatedResult.rows[0];

    await client.query(`SELECT pg_advisory_xact_lock(hashtext($1::text));`, [ideaId]);

    const versionNumberQuery = `
      SELECT COALESCE(MAX(version_number), 0) + 1 AS next_version
      FROM idea_versions
      WHERE idea_id = $1;
    `;
    const versionNumberResult = await client.query(versionNumberQuery, [ideaId]);
    const versionNumber = Number(versionNumberResult.rows[0].next_version);

    const insertVersionQuery = `
      INSERT INTO idea_versions (idea_id, version_number, title, summary, category, tags, raw_text, refined_text)
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8);
    `;
    const insertVersionValues = [
      ideaId,
      versionNumber,
      payload.title,
      payload.summary,
      payload.category,
      JSON.stringify(payload.tags),
      payload.raw_text,
      payload.refined_text,
    ];
    await client.query(insertVersionQuery, insertVersionValues);

    await client.query("COMMIT");
    return {
      idea: mapIdeaRow(idea),
      version_number: versionNumber,
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
