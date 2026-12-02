import { fetchJSON, pickRandom, shuffleArray } from './client.js';

function reconstructInvertedAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const words = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words[pos] = word;
    }
  }
  return words.filter(Boolean).join(' ');
}

async function searchWikipediaArticle(query) {
  const searchParams = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: '8',
    format: 'json',
    origin: '*'
  });

  const searchData = await fetchJSON(
    `https://en.wikipedia.org/w/api.php?${searchParams}`
  );
  const hits = searchData?.query?.search || [];
  const chosen = pickRandom(hits);
  if (!chosen) return null;

  const summary = await fetchJSON(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(chosen.title)}`
  );
  if (!summary?.extract) return null;

  return {
    id: `wiki-${summary.pageid || chosen.pageid}`,
    type: 'article',
    title: summary.title || chosen.title,
    content: summary.extract,
    attribution: 'Wikipedia',
    sourceUrl:
      summary.content_urls?.desktop?.page ||
      `https://en.wikipedia.org/wiki/${encodeURIComponent(chosen.title)}`
  };
}

async function searchOpenAlexArticle(query) {
  const params = new URLSearchParams({
    search: query,
    filter: 'has_abstract:true',
    'per-page': '10'
  });

  const data = await fetchJSON(`https://api.openalex.org/works?${params}`);
  const results = data?.results || [];

  const candidates = results
    .map((work) => {
      const abstract = reconstructInvertedAbstract(work.abstract_inverted_index);
      if (!abstract || !work.title) return null;
      const author = work.authorships?.[0]?.author?.display_name;
      const venue = work.primary_location?.source?.display_name;
      return {
        id: `openalex-${work.id.split('/').pop()}`,
        type: 'article',
        title: work.title,
        content: abstract,
        attribution: [author, venue].filter(Boolean).join(' · ') || 'OpenAlex',
        sourceUrl: work.doi || work.id
      };
    })
    .filter(Boolean);

  return pickRandom(candidates);
}

async function searchHackerNewsArticle(query) {
  const params = new URLSearchParams({
    query,
    tags: 'story',
    hitsPerPage: '12'
  });

  const data = await fetchJSON(`https://hn.algolia.com/api/v1/search?${params}`);
  const hits = data?.hits || [];

  const candidates = hits
    .filter((hit) => hit.title && (hit.url || hit.objectID))
    .map((hit) => {
      const storyUrl =
        hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`;
      let domain = 'Hacker News';
      try {
        if (hit.url) domain = new URL(hit.url).hostname.replace(/^www\./, '');
      } catch {
        // Keep default label
      }
      return {
        id: `hn-${hit.objectID}`,
        type: 'article',
        title: hit.title,
        content:
          hit.story_text?.replace(/<[^>]*>/g, '').trim() ||
          `Featured story via ${domain} (${hit.points || 0} points, ${hit.num_comments || 0} comments).`,
        attribution: domain,
        sourceUrl: storyUrl
      };
    });

  return pickRandom(candidates);
}

export async function fetchArticle(textualQuery, fallbackTopic = '') {
  const providers = shuffleArray([
    searchWikipediaArticle,
    searchOpenAlexArticle,
    searchHackerNewsArticle
  ]);

  try {
    for (const provider of providers) {
      const hit = await provider(textualQuery);
      if (hit) return hit;
    }

    if (fallbackTopic && fallbackTopic !== textualQuery) {
      for (const provider of providers) {
        const fallbackHit = await provider(fallbackTopic);
        if (fallbackHit) return fallbackHit;
      }
    }

    return null;
  } catch {
    return null;
  }
}
