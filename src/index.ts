import { fromHono } from "chanfana";
import { Hono } from "hono";

type Feedback = {
  id: string;
  source: string;
  message: string;
  sentiment: string;
  created_at: string;
};

type Env = {
  DB: D1Database;
  AI: any;
};

const app = new Hono<{ Bindings: Env }>();

/* ------------------ ✅ CORS (FIXED FOR HONO) ------------------ */
app.use("*", async (c, next) => {
  if (c.req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    });
  }

  await next();

  c.header("Access-Control-Allow-Origin", "*");
  c.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  c.header("Access-Control-Allow-Headers", "Content-Type");
});

/* ------------------ OpenAPI setup ------------------ */
const openapi = fromHono(app, {
  docs_url: "/",
  schema: {
    info: {
      title: "Feedback API",
      version: "1.0.0",
      description: "API for collecting and viewing feedback submissions",
    },
  },
});

/* ------------------ Helper: cosine similarity ------------------ */
function cosineSimilarity(a: number[], b: number[]) {
  const dot = a.reduce((sum, val, i) => sum + val * b[i], 0);
  const magA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
  const magB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
  return dot / (magA * magB);
}

/* ------------------ GET all feedback ------------------ */
openapi.get("/api/feedback", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, source, message, sentiment, created_at FROM feedback ORDER BY created_at DESC"
  ).all();

  return c.json(results ?? []);
});

/* ------------------ POST new feedback ------------------ */
openapi.post("/api/feedback", async (c) => {
  const db = c.env.DB;
  const ai = c.env.AI;

  const body: Partial<Feedback> = await c.req.json();
  const message = body.message?.trim() ?? "";
  const source = body.source ?? "";

  if (!message) {
    return c.json({ error: "Message is required" }, 400);
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  /* ---------- Embedding ---------- */
  const embeddingResponse = await ai.run(
    "@cf/baai/bge-base-en-v1.5",
    { text: message }
  );
  const embedding: number[] = embeddingResponse.data[0];

  /* ---------- Deduplication ---------- */
  const { results: existing } = await db.prepare(
    "SELECT id, embedding FROM feedback ORDER BY created_at DESC LIMIT 20"
  ).all();

  for (const row of existing ?? []) {
    if (!row.embedding) continue;

    const similarity = cosineSimilarity(
      embedding,
      JSON.parse(row.embedding)
    );

    if (similarity > 0.85) {
      return c.json(
        {
          duplicate: true,
          message: "Similar feedback already exists",
          existing_feedback_id: row.id,
        },
        200
      );
    }
  }

  /* ---------- Sentiment ---------- */
  let sentiment = "unknown";
  try {
    const sResp = await ai.run("@cf/meta/llama-3-8b-instruct", {
      messages: [
        {
          role: "system",
          content:
            "Classify sentiment. Respond with only one word: positive, negative, or mixed.",
        },
        { role: "user", content: message },
      ],
    });

    const s =
      (sResp?.result?.response || sResp?.response)
        ?.trim()
        .toLowerCase() ?? "";

    if (["positive", "negative", "mixed"].includes(s)) {
      sentiment = s;
    }
  } catch {}

  /* ---------- Insert ---------- */
  await db
    .prepare(
      `
      INSERT INTO feedback (id, source, message, sentiment, embedding, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
      `
    )
    .bind(
      id,
      source,
      message,
      sentiment,
      JSON.stringify(embedding),
      now
    )
    .run();

  return c.json(
    { id, source, message, sentiment, created_at: now },
    201
  );
});

export default app;
