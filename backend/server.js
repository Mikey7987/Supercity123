import express from "express";
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const app = express();
const port = Number(process.env.PORT || 3000);
const dbPath = process.env.DB_PATH || "./data/supercity.sqlite";
const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
const apiKey = process.env.OPENAI_API_KEY;

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));

mkdirSync(dirname(dbPath), { recursive: true });
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS npc_memory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id TEXT NOT NULL,
    npc_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user','assistant')),
    content TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS idx_npc_memory_lookup
    ON npc_memory(player_id, npc_id, created_at);
`);

const insertMessage = db.prepare(
  "INSERT INTO npc_memory (player_id, npc_id, role, content) VALUES (?, ?, ?, ?)"
);
const getHistory = db.prepare(
  "SELECT role, content FROM npc_memory WHERE player_id = ? AND npc_id = ? ORDER BY id DESC LIMIT 20"
);

const cleanId = (value) =>
  typeof value === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(value) ? value : null;

app.get("/health", (_req, res) => res.json({ ok: true, service: "super-city-ai" }));

app.post("/v1/chat", async (req, res) => {
  const playerId = cleanId(req.body?.playerId);
  const npcId = cleanId(req.body?.npcId);
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";

  if (!playerId || !npcId || !message || message.length > 1500) {
    return res.status(400).json({ error: "playerId, npcId and a message (1-1500 chars) are required." });
  }
  if (!apiKey) return res.status(503).json({ error: "AI service is not configured yet." });

  const previous = getHistory.all(playerId, npcId).reverse();
  const npcName = typeof req.body?.npcName === "string"
    ? req.body.npcName.slice(0, 80)
    : "a character";

  const messages = [
    {
      role: "system",
      content: `You are ${npcName}, a fictional character in Super City. Stay in character, respond naturally and concisely, and remember the conversation context supplied below. Do not claim to perform actions in the game. Keep content suitable for a general teen audience; do not produce sexual content or graphic violence.`
    },
    ...previous,
    { role: "user", content: message }
  ];

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ model, messages, temperature: 0.8, max_tokens: 220 })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("AI provider error:", response.status, data?.error?.code || "unknown");
      return res.status(502).json({ error: "The AI provider could not complete the reply." });
    }
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) return res.status(502).json({ error: "The AI provider returned an empty reply." });

    const save = db.transaction(() => {
      insertMessage.run(playerId, npcId, "user", message);
      insertMessage.run(playerId, npcId, "assistant", reply);
    });
    save();
    return res.json({ npcId, reply });
  } catch (error) {
    console.error("Chat request failed:", error?.message || "unknown error");
    return res.status(502).json({ error: "Could not reach the AI provider." });
  }
});

app.listen(port, () => console.log(`Super City AI backend listening on ${port}`));
