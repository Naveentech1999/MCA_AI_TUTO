"use strict";
const { SYSTEM_PROMPT } = require("../lib/prompt");

const API_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";
const MAX_TOKENS = parseInt(process.env.MAX_TOKENS || "3000", 10);
const RATE_LIMIT = parseInt(process.env.RATE_LIMIT_PER_MIN || "20", 10);

// Best-effort per-instance rate limit. For strict limits use Vercel Firewall or Upstash.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) hits.clear();
  return arr.length > RATE_LIMIT;
}

function validate(messages) {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 40) return "Invalid messages.";
  let total = 0;
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string" || !m.content.trim()) return "Invalid message.";
    if (m.role !== (i % 2 === 0 ? "user" : "assistant")) return "Messages must alternate user/assistant.";
    total += m.content.length;
  }
  if (messages[messages.length - 1].role !== "user") return "Last message must be from user.";
  if (total > 60000) return "Input too long.";
  return null;
}

function extractJson(text) {
  const t = text.replace(/```json|```/g, "").trim();
  const s = t.indexOf("{"), e = t.lastIndexOf("}");
  if (s < 0 || e < s) throw new Error("No JSON in model reply");
  return JSON.parse(t.slice(s, e + 1));
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "Server is missing ANTHROPIC_API_KEY.", code: "not_configured" });

  const ip = String(req.headers["x-forwarded-for"] || "anon").split(",")[0].trim();
  if (limited(ip)) return res.status(429).json({ error: "Too many requests. Please wait a minute.", code: "rate_limited" });

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const bad = validate(body.messages);
  if (bad) return res.status(400).json({ error: bad });
  const wantJson = body.json === true;

  try {
    const r = await fetch(API_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: wantJson ? Math.max(MAX_TOKENS, 4000) : MAX_TOKENS,
        system: SYSTEM_PROMPT,
        messages: body.messages,
      }),
    });
    const data = await r.json();
    if (!r.ok) {
      console.error("Anthropic error", r.status, data && data.error);
      return res.status(502).json({ error: "The AI service returned an error.", code: "upstream_" + r.status });
    }
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    const truncated = data.stop_reason === "max_tokens";
    if (wantJson) {
      try { return res.status(200).json({ json: extractJson(text) }); }
      catch (e) { return res.status(502).json({ error: "Model did not return valid JSON. Try again.", code: "bad_json" }); }
    }
    return res.status(200).json({ text, truncated });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Server error.", code: "server_error" });
  }
};
