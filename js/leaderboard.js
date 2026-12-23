// Hybrid Leaderboard client: Cloudflare Workers + D1 Free tier with automatic offline fallback

export const API_BASE = "https://santa-sort-api.shakebenn.workers.dev";
const HISTORY_KEY = "santa_sort_history_v1";
const NAME_KEY = "santa_sort_player_name_v1";

function safeReadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function getSavedPlayerName() {
  try {
    return (localStorage.getItem(NAME_KEY) || "").slice(0, 8);
  } catch {
    return "";
  }
}

export function savePlayerName(name) {
  try {
    localStorage.setItem(NAME_KEY, String(name || "").slice(0, 8));
  } catch {}
}

export function getLocalHistory() {
  const list = safeReadJSON(HISTORY_KEY, []);
  return Array.isArray(list) ? list.slice(0, 5) : [];
}

export function saveLocalRun(summary) {
  if (!summary || summary.score <= 0) return getLocalHistory();
  const list = getLocalHistory();
  list.push({
    score: Math.round(summary.score),
    rank: summary.rank?.grade || "C",
    maxCombo: summary.stats?.maxCombo || 0,
    correct: summary.stats?.correct || 0,
    at: Date.now(),
  });
  list.sort((a, b) => b.score - a.score || a.at - b.at);
  const top5 = list.slice(0, 5);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(top5));
  } catch {}
  return top5;
}

// Calibrated from our 300-trial simulation:
// casual ~6,270 / normal ~12,825 / skilled ~26,025
function erf(x) {
  const sign = x >= 0 ? 1 : -1;
  const a = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * a);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t) * Math.exp(-a * a);
  return sign * y;
}

export function estimatePercentile(score) {
  const mean = 10500;
  const std = 4800;
  const z = (score - mean) / std;
  const cdf = 0.5 * (1 + erf(z / Math.SQRT2));
  const topPct = Math.max(0.1, Math.min(99.9, (1 - cdf) * 100));
  return Number(topPct < 10 ? topPct.toFixed(1) : Math.round(topPct));
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLeaderboard(score = null, limit = 10) {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (typeof score === "number" && Number.isFinite(score) && score >= 0) {
    qs.set("score", String(Math.round(score)));
  }

  try {
    const res = await fetchWithTimeout(`${API_BASE}/api/scores?${qs.toString()}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    }, 3500);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    if (!data || !Array.isArray(data.entries)) {
      throw new Error("Invalid leaderboard payload");
    }
    return {
      mode: "online",
      entries: data.entries,
      totalPlayers: Number(data.totalPlayers || 0),
      yourRank: data.yourRank != null ? Number(data.yourRank) : null,
      percentile: score != null ? estimatePercentile(score) : null,
      localHistory: getLocalHistory(),
    };
  } catch {
    return {
      mode: "fallback",
      entries: [],
      totalPlayers: 0,
      yourRank: null,
      percentile: score != null ? estimatePercentile(score) : null,
      localHistory: getLocalHistory(),
    };
  }
}

export async function submitLeaderboardScore({ name, score, correct, maxCombo, bombYeet }) {
  const cleanName = String(name || "").trim().slice(0, 8) || "匿名サンタ";
  savePlayerName(cleanName);

  try {
    const res = await fetchWithTimeout(`${API_BASE}/api/scores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: cleanName,
        score: Math.round(score),
        correct: Math.round(correct),
        maxCombo: Math.round(maxCombo),
        bombYeet: Math.round(bombYeet),
      }),
    }, 5000);

    let data = null;
    try {
      data = await res.json();
    } catch {}

    if (res.status === 201 && data && data.ok) {
      return {
        mode: "online",
        ok: true,
        name: data.name,
        score: data.score,
        rank: data.rank,
        yourRank: Number(data.yourRank || 1),
        totalPlayers: Number(data.totalPlayers || 1),
        entries: Array.isArray(data.entries) ? data.entries : [],
      };
    }

    if (res.status === 400 || res.status === 429 || res.status === 413) {
      return {
        mode: "online",
        ok: false,
        status: res.status,
        error: data?.error || "登録できませんでした",
      };
    }

    throw new Error(`HTTP ${res.status}`);
  } catch {
    return {
      mode: "fallback",
      ok: false,
      error: "混雑中のためローカル保存のみに切り替えました",
      percentile: estimatePercentile(score),
      localHistory: getLocalHistory(),
    };
  }
}
