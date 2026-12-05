/**
 * Normalized Card Schema:
 * {
 *   id: string,          // Unique deterministic ID (e.g., "photo-12345")
 *   type: 'photo' | 'gif' | 'quote' | 'article' | 'video',
 *   title: string,
 *   content: string,     // Quote text, article extract, or caption
 *   mediaUrl: string,    // Image URL, GIF URL, or YouTube embed ID
 *   sourceUrl: string,   // Original attribution / read-more link
 *   attribution: string  // Author, photographer, or domain
 * }
 */

const CACHE_TTL_MS = 30 * 60 * 1000;
const COOLDOWN_MS = 20 * 1000;
const memoryCache = new Map(); // url -> { at, data }
const inFlight = new Map(); // url -> Promise
const cooldownUntil = new Map(); // host -> timestamp
const STORE_PREFIX = 'bentomuse:http:';

function readStored(url) {
  try {
    const raw = sessionStorage.getItem(STORE_PREFIX + url);
    if (!raw) return null;
    const entry = JSON.parse(raw);
    return Date.now() - entry.at < CACHE_TTL_MS ? entry : null;
  } catch {
    return null;
  }
}

function writeStored(url, entry) {
  try {
    sessionStorage.setItem(STORE_PREFIX + url, JSON.stringify(entry));
  } catch {
    /* storage full or unavailable: memory cache still works */
  }
}

/**
 * GET JSON with a short-lived cache (so repeated rolls reuse search pools instead of
 * hammering rate-limited APIs), in-flight de-duplication, and a brief per-host cool-down
 * after a failure. Failures are logged to the console so they can be diagnosed.
 */
export async function fetchJSON(url, { timeoutMs = 7000, headers = {} } = {}) {
  const cached = memoryCache.get(url) || readStored(url);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    memoryCache.set(url, cached);
    return cached.data;
  }
  if (inFlight.has(url)) return inFlight.get(url);

  const host = new URL(url).host;
  if ((cooldownUntil.get(host) || 0) > Date.now()) {
    throw new Error(`${host} cooling down after a recent failure`);
  }

  const request = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json', ...headers }
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      const entry = { at: Date.now(), data };
      memoryCache.set(url, entry);
      writeStored(url, entry);
      return data;
    } catch (error) {
      cooldownUntil.set(host, Date.now() + COOLDOWN_MS);
      console.warn(`[BentoMuse] request to ${host} failed: ${error.message}`);
      throw error;
    } finally {
      clearTimeout(timer);
    }
  })();

  inFlight.set(url, request);
  try {
    return await request;
  } finally {
    inFlight.delete(url);
  }
}

export function pickRandom(items) {
  if (!Array.isArray(items) || !items.length) return null;
  return items[Math.floor(Math.random() * items.length)];
}

export function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
