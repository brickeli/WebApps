import { fetchJSON, pickRandom } from './client.js';
import { gather, quoted, selectBest, uniqueBy, uniqueStrings } from './relevance.js';

const WIKIQUOTE_API = 'https://en.wikiquote.org/w/api.php';

async function searchWikiquotePages(term, limit) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    list: 'search',
    srsearch: term,
    srlimit: String(limit)
  });
  const data = await fetchJSON(`${WIKIQUOTE_API}?${params}`);
  return (data?.query?.search || []).map((p) => ({ pageid: p.pageid, title: p.title }));
}

async function wikiquoteCandidates(page, sourceWeight) {
  const params = new URLSearchParams({
    action: 'parse',
    format: 'json',
    origin: '*',
    pageid: String(page.pageid),
    prop: 'text'
  });
  const data = await fetchJSON(`${WIKIQUOTE_API}?${params}`);
  const html = data?.parse?.text?.['*'];
  if (!html) return [];

  const doc = new DOMParser().parseFromString(html, 'text/html');
  return Array.from(doc.querySelectorAll('.mw-parser-output li'))
    .map((li) => {
      const clone = li.cloneNode(true);
      clone.querySelectorAll('ul, dl, table, .mw-editsection').forEach((el) => el.remove());
      return clone.textContent.replace(/\s+/g, ' ').trim();
    })
    .filter((text) => text.length >= 20 && text.length <= 360 && !/^[—–~-]/.test(text))
    .map((text) => ({
      id: `quote-wq-${page.pageid}-${text.slice(0, 16)}`,
      type: 'quote',
      title: page.title,
      content: text,
      text,
      mediaUrl: '',
      sourceUrl: `https://en.wikiquote.org/?curid=${page.pageid}`,
      attribution: page.title,
      sourceWeight
    }));
}

/**
 * Two kinds of Wikiquote page feed the pool: pages about the topic, and one page
 * about a word from the mood. Lines are then judged individually, so a page like
 * "Love" only contributes lines that actually mention a mood or topic word.
 */
async function searchWikiquote(ctx) {
  const moodTerm = pickRandom(ctx.mood.textual);

  const [topicResults, moodPages] = await Promise.all([
    Promise.allSettled(
      uniqueStrings([quoted(ctx.topic), ctx.topic]).map((q) => searchWikiquotePages(q, 3))
    ),
    moodTerm ? searchWikiquotePages(moodTerm, 2).catch(() => []) : Promise.resolve([])
  ]);

  const topicPages = uniqueBy(
    topicResults.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])),
    (p) => p.pageid
  ).slice(0, 2);
  const moodPage = moodPages.find((p) => !topicPages.some((t) => t.pageid === p.pageid));

  return gather([
    ...topicPages.map((p) => () => wikiquoteCandidates(p, 1)),
    ...(moodPage ? [() => wikiquoteCandidates(moodPage, 0.9)] : [])
  ]);
}

async function searchPoetryDB(term, sourceWeight) {
  const poems = await fetchJSON(`https://poetrydb.org/lines/${encodeURIComponent(term)}`);
  if (!Array.isArray(poems)) return [];

  return poems
    .slice(0, 15)
    .map((poem) => {
      const lines = (poem?.lines || []).map((l) => l.trim()).filter(Boolean);
      if (!lines.length) return null;

      const matchIdx = lines.findIndex((l) => l.toLowerCase().includes(term.toLowerCase()));
      const start = matchIdx !== -1 ? Math.max(0, matchIdx - 1) : 0;
      const excerpt = lines.slice(start, start + 4).join(' / ');
      if (excerpt.length < 15) return null;

      return {
        id: `quote-pdb-${poem.title}-${start}`,
        type: 'quote',
        title: poem.title || 'PoetryDB',
        content: excerpt,
        text: excerpt,
        mediaUrl: '',
        sourceUrl: 'https://poetrydb.org',
        attribution: `${poem.author || 'Unknown'} — “${poem.title}”`,
        sourceWeight
      };
    })
    .filter(Boolean);
}

/**
 * Quotes are mood-driven. Few quotes mention a topic like "Desert Modernism",
 * but plenty speak to a feeling, so a line qualifies if it mentions the mood or
 * the topic. Topic matches rank first and mood matches fill in. One generic word
 * of the topic (the "city" in "Solarpunk Cities") is not enough to qualify.
 * There is no random-aphorism fallback: no match means no quote card.
 */
export async function fetchQuote(ctx) {
  try {
    const moodTerm = pickRandom(ctx.mood.textual);
    const topicWord = [...ctx.topicWords]
      .filter((w) => w.length >= 5)
      .sort((a, b) => b.length - a.length)[0];

    const pool = await gather([
      () => searchWikiquote(ctx),
      ...(moodTerm ? [() => searchPoetryDB(moodTerm, 0.7)] : []),
      ...(topicWord ? [() => searchPoetryDB(topicWord, 0.7)] : [])
    ]);

    return await selectBest(pool, ctx, {
      moodKey: 'textual',
      moodWeight: 5,
      moodInTitle: false, // a page called "Joy" does not make every line on it joyful
      accept: (rel) => rel.coverage >= 0.5 || rel.mood > 0
    });
  } catch {
    return null;
  }
}
