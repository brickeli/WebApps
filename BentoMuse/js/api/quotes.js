import { fetchJSON, pickRandom, shuffleArray } from './client.js';

function getTopicFallbackWords(topic) {
  const words = String(topic || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const firstTwo = words.slice(0, 2);
  if (firstTwo.length === 2 && Math.random() < 0.5) {
    return [firstTwo[1], firstTwo[0]];
  }
  return firstTwo;
}

async function searchWikiquote(searchTerm) {
  const cleanTerm = String(searchTerm || '').trim();
  if (!cleanTerm) return null;

  const searchParams = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    list: 'search',
    srsearch: cleanTerm,
    srlimit: '5'
  });

  const searchData = await fetchJSON(
    `https://en.wikiquote.org/w/api.php?${searchParams}`
  );
  const pages = searchData?.query?.search || [];
  if (!pages.length) return null;

  for (const page of pages.slice(0, 2)) {
    const parseParams = new URLSearchParams({
      action: 'parse',
      format: 'json',
      origin: '*',
      pageid: String(page.pageid),
      prop: 'text'
    });

    const parseData = await fetchJSON(
      `https://en.wikiquote.org/w/api.php?${parseParams}`
    );
    const html = parseData?.parse?.text?.['*'];
    if (!html) continue;

    const doc = new DOMParser().parseFromString(html, 'text/html');
    const items = Array.from(doc.querySelectorAll('.mw-parser-output li'))
      .map((li) => {
        const clone = li.cloneNode(true);
        clone.querySelectorAll('ul, dl, table, .mw-editsection').forEach((el) => el.remove());
        return clone.textContent.replace(/\s+/g, ' ').trim();
      })
      .filter(
        (text) =>
          text.length >= 20 &&
          text.length <= 360 &&
          !/^[—–~-]/.test(text)
      );

    const quoteText = pickRandom(items);
    if (quoteText) {
      return {
        id: `quote-wq-${page.pageid}-${quoteText.slice(0, 16)}`,
        type: 'quote',
        title: page.title,
        content: quoteText,
        mediaUrl: '',
        sourceUrl: `https://en.wikiquote.org/?curid=${page.pageid}`,
        attribution: page.title
      };
    }
  }

  return null;
}

async function searchPoetryDB(searchTerm) {
  const cleanTerm = String(searchTerm || '').trim();
  if (!cleanTerm) return null;

  const poems = await fetchJSON(
    `https://poetrydb.org/lines/${encodeURIComponent(cleanTerm)}`
  );
  if (!Array.isArray(poems) || !poems.length) return null;

  const poem = pickRandom(poems.slice(0, 15));
  const lines = (poem?.lines || []).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;

  const matchIdx = lines.findIndex((l) =>
    l.toLowerCase().includes(cleanTerm.toLowerCase())
  );
  const start = matchIdx !== -1 ? Math.max(0, matchIdx - 1) : 0;
  const excerpt = lines.slice(start, start + 4).join(' / ');

  if (excerpt.length < 15) return null;

  return {
    id: `quote-pdb-${poem.title}-${start}`,
    type: 'quote',
    title: poem.title || 'PoetryDB',
    content: excerpt,
    mediaUrl: '',
    sourceUrl: 'https://poetrydb.org',
    attribution: `${poem.author || 'Unknown'} — “${poem.title}”`
  };
}

async function searchDummyJsonQuote(keywords = []) {
  const data = await fetchJSON('https://dummyjson.com/quotes?limit=100');
  const quotes = data?.quotes || [];
  if (!quotes.length) return null;

  const lowered = keywords.map((k) => k.toLowerCase()).filter((k) => k.length > 2);
  const matched = lowered.length
    ? quotes.filter((q) =>
        lowered.some((kw) => q.quote?.toLowerCase().includes(kw))
      )
    : [];

  const chosen = pickRandom(matched.length ? matched : quotes);
  if (!chosen) return null;

  return {
    id: `quote-dj-${chosen.id}`,
    type: 'quote',
    title: chosen.author || 'Quote',
    content: chosen.quote,
    mediaUrl: '',
    sourceUrl: 'https://dummyjson.com/quotes',
    attribution: chosen.author || 'Unknown'
  };
}

export async function fetchQuote(query, fallbackTopic = '') {
  try {
    const keywordProviders = shuffleArray([searchWikiquote, searchPoetryDB]);

    // 1. Try blended query across Wikiquote and PoetryDB
    for (const provider of keywordProviders) {
      const hit = await provider(query);
      if (hit) return hit;
    }

    // 2. Try raw topic and individual topic words
    if (fallbackTopic && fallbackTopic !== query) {
      for (const provider of keywordProviders) {
        const topicHit = await provider(fallbackTopic);
        if (topicHit) return topicHit;
      }

      for (const word of getTopicFallbackWords(fallbackTopic)) {
        for (const provider of keywordProviders) {
          const wordHit = await provider(word);
          if (wordHit) return wordHit;
        }
      }
    }

    // 3. Final fallback: keyword-filtered or random aphorism from DummyJSON
    const fallbackTerms = [
      ...getTopicFallbackWords(fallbackTopic),
      ...String(query || '').split(/\s+/)
    ];
    return await searchDummyJsonQuote(fallbackTerms);
  } catch {
    return null;
  }
}
