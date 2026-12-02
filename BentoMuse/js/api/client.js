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

export async function fetchJSON(url, { timeoutMs = 7000, headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', ...headers }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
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
