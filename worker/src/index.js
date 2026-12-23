// Cloudflare Worker: santa-sort-api (D1 Free tier + edge cache + anti-cheat + rate limit)

const CACHE_KEY_URL = "https://santa-sort-api.shakebenn.workers.dev/__cache/top20";
const MAX_BODY_BYTES = 2048;
const MAX_SCORE = 135000;
const MIN_SCORE = 100;
const MAX_CORRECT = 330;
const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_MAX_POSTS = 5;
const RATE_COOLDOWN_MS = 15 * 1000; // 15 seconds between posts

const BLOCKED_NAME_PATTERNS = [
  /https?:/i,
  /www\./i,
  /\.com\b/i,
  /\.net\b/i,
  /\.jp\b/i,
  /\.xyz\b/i,
  /死ね|殺す|バカ|アホ|クソ|チンポ|マンコ|セックス|fuck|shit/i,
];

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (origin === "https://kota-ohno.github.io") return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  return false;
}

function corsHeaders(origin) {
  const allow = isAllowedOrigin(origin) ? origin : "https://kota-ohno.github.io";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(data, status, origin, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(origin),
      ...extraHeaders,
    },
  });
}

function computeRank(score) {
  if (score >= 65000) return "SSS";
  if (score >= 45000) return "SS";
  if (score >= 30000) return "S+";
  if (score >= 18000) return "S";
  if (score >= 11000) return "A";
  if (score >= 5500) return "B";
  return "C";
}

function sanitizeName(raw) {
  if (typeof raw !== "string") return "匿名サンタ";
  // Strip control chars, newlines, and collapse spaces
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "匿名サンタ";
  const chars = Array.from(cleaned).slice(0, 8).join("");
  for (const re of BLOCKED_NAME_PATTERNS) {
    if (re.test(chars)) return null;
  }
  return chars;
}

async function hashIP(ip) {
  const enc = new TextEncoder();
  const data = enc.encode(`${ip || "unknown"}|santa-sort-2026`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < 16; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

async function readBoundedText(request, maxBytes) {
  const contentLength = Number(request.headers.get("content-length") || "0");
  if (contentLength > maxBytes) {
    return { error: "payload_too_large" };
  }
  if (!request.body) {
    return { text: "" };
  }
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      return { error: "payload_too_large" };
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { text: new TextDecoder().decode(merged) };
}

async function fetchTop20FromDB(env) {
  const [topRes, countRes] = await env.DB.batch([
    env.DB.prepare(
      `SELECT id, name, score, rank, max_combo AS maxCombo, correct, bomb_yeet AS bombYeet, created_at AS createdAt
       FROM scores
       ORDER BY score DESC, created_at ASC
       LIMIT 20`
    ),
    env.DB.prepare(`SELECT COUNT(*) AS total FROM scores`),
  ]);

  const entries = (topRes.results || []).map((row, idx) => ({
    position: idx + 1,
    id: row.id,
    name: row.name,
    score: row.score,
    rank: row.rank,
    maxCombo: row.maxCombo,
    correct: row.correct,
    bombYeet: row.bombYeet,
    createdAt: row.createdAt,
  }));
  const totalPlayers = Number(countRes.results?.[0]?.total || 0);
  return { entries, totalPlayers, updatedAt: Date.now() };
}

async function getTop20Cached(env, ctx) {
  const cache = caches.default;
  const cacheReq = new Request(CACHE_KEY_URL, { method: "GET" });
  const hit = await cache.match(cacheReq);
  if (hit) {
    return await hit.json();
  }
  const fresh = await fetchTop20FromDB(env);
  const toCache = new Response(JSON.stringify(fresh), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=15",
    },
  });
  ctx.waitUntil(cache.put(cacheReq, toCache));
  return fresh;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    try {
      // Health endpoint
      if (url.pathname === "/api/health" && request.method === "GET") {
        return jsonResponse({ ok: true, service: "santa-sort-api" }, 200, origin, {
          "Cache-Control": "no-store",
        });
      }

      // GET /api/scores?limit=20&score=<optionalInt>
      if (url.pathname === "/api/scores" && request.method === "GET") {
        const limitParam = parseInt(url.searchParams.get("limit") || "20", 10);
        const limit = Number.isFinite(limitParam) ? Math.max(1, Math.min(20, limitParam)) : 20;
        const scoreParam = url.searchParams.get("score");

        const base = await getTop20Cached(env, ctx);
        let yourRank = null;
        if (scoreParam !== null && scoreParam !== "") {
          const parsedScore = Number(scoreParam);
          if (Number.isInteger(parsedScore) && parsedScore >= 0 && parsedScore <= MAX_SCORE) {
            const rankRow = await env.DB.prepare(
              `SELECT COUNT(*) + 1 AS rank FROM scores WHERE score > ?`
            )
              .bind(parsedScore)
              .first();
            yourRank = Number(rankRow?.rank || 1);
          }
        }

        return jsonResponse(
          {
            mode: "online",
            entries: base.entries.slice(0, limit),
            totalPlayers: base.totalPlayers,
            yourRank,
            updatedAt: base.updatedAt,
          },
          200,
          origin,
          { "Cache-Control": "public, max-age=5" }
        );
      }

      // POST /api/scores
      if (url.pathname === "/api/scores" && request.method === "POST") {
        // Reject disallowed browser origins
        if (origin && !isAllowedOrigin(origin)) {
          console.log(JSON.stringify({ event: "forbidden_origin", origin }));
          return jsonResponse({ error: "許可されていない送信元です" }, 403, origin);
        }

        const bodyRead = await readBoundedText(request, MAX_BODY_BYTES);
        if (bodyRead.error) {
          return jsonResponse({ error: "リクエストサイズが大きすぎます" }, 413, origin);
        }

        let payload;
        try {
          payload = JSON.parse(bodyRead.text);
        } catch {
          return jsonResponse({ error: "不正なJSONです" }, 400, origin);
        }

        const name = sanitizeName(payload?.name);
        if (name === null) {
          return jsonResponse({ error: "使用できない表現が名前に含まれています" }, 400, origin);
        }

        const score = Number(payload?.score);
        const correct = Number(payload?.correct);
        const maxCombo = Number(payload?.maxCombo ?? 0);
        const bombYeet = Number(payload?.bombYeet ?? 0);

        if (
          !Number.isInteger(score) ||
          score < MIN_SCORE ||
          score > MAX_SCORE ||
          !Number.isInteger(correct) ||
          correct < 1 ||
          correct > MAX_CORRECT ||
          !Number.isInteger(maxCombo) ||
          maxCombo < 0 ||
          maxCombo > correct ||
          !Number.isInteger(bombYeet) ||
          bombYeet < 0 ||
          bombYeet > correct
        ) {
          return jsonResponse({ error: "スコアデータが不正です" }, 400, origin);
        }

        // Plausibility check against game scoring rules (accounts for combo x2 + FEVER x2 + Gold x2)
        if (score > correct * 780 + 600) {
          return jsonResponse({ error: "スコアの整合性チェックに失敗しました" }, 400, origin);
        }

        const ip = request.headers.get("CF-Connecting-IP") || "local";
        const ipHash = await hashIP(ip);
        const now = Date.now();

        // IP rate limit check
        const recent = await env.DB.prepare(
          `SELECT created_at FROM scores WHERE ip_hash = ? AND created_at > ? ORDER BY created_at DESC LIMIT ?`
        )
          .bind(ipHash, now - RATE_WINDOW_MS, RATE_MAX_POSTS)
          .all();

        const rows = recent.results || [];
        if (rows.length >= RATE_MAX_POSTS) {
          return jsonResponse(
            { error: "登録回数の上限に達しました。少し時間をおいてからお試しください。" },
            429,
            origin
          );
        }
        if (rows.length > 0 && now - Number(rows[0].created_at) < RATE_COOLDOWN_MS) {
          return jsonResponse(
            { error: "連続登録はできません。15秒ほど待ってからお試しください。" },
            429,
            origin
          );
        }

        const rank = computeRank(score);
        await env.DB.prepare(
          `INSERT INTO scores (name, score, rank, max_combo, correct, bomb_yeet, ip_hash, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(name, score, rank, maxCombo, correct, bombYeet, ipHash, now)
          .run();

        // Purge edge cache immediately so submitter sees themselves
        const cache = caches.default;
        ctx.waitUntil(cache.delete(new Request(CACHE_KEY_URL, { method: "GET" })));

        const fresh = await fetchTop20FromDB(env);
        const rankRow = await env.DB.prepare(
          `SELECT COUNT(*) + 1 AS rank FROM scores WHERE score > ?`
        )
          .bind(score)
          .first();
        const yourRank = Number(rankRow?.rank || 1);

        // Refresh edge cache asynchronously
        const toCache = new Response(JSON.stringify(fresh), {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "public, max-age=15",
          },
        });
        ctx.waitUntil(cache.put(new Request(CACHE_KEY_URL, { method: "GET" }), toCache));

        console.log(JSON.stringify({ event: "score_submitted", score, rank, yourRank, totalPlayers: fresh.totalPlayers }));

        return jsonResponse(
          {
            mode: "online",
            ok: true,
            name,
            score,
            rank,
            yourRank,
            totalPlayers: fresh.totalPlayers,
            entries: fresh.entries,
          },
          201,
          origin,
          { "Cache-Control": "no-store" }
        );
      }

      return jsonResponse({ error: "Not Found" }, 404, origin);
    } catch (err) {
      console.error(
        JSON.stringify({
          event: "worker_error",
          path: url.pathname,
          method: request.method,
          error: err instanceof Error ? err.message : String(err),
        })
      );
      return jsonResponse({ error: "サーバーエラーが発生しました" }, 500, origin);
    }
  },
};
