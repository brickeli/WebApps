import { fetchJSON } from './client.js';
import { gather, quoted, selectBest, stripHTML, uniqueStrings } from './relevance.js';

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

async function searchWikipedia(query) {
  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: '10',
    srprop: 'snippet',
    format: 'json',
    origin: '*'
  });

  const data = await fetchJSON(`https://en.wikipedia.org/w/api.php?${params}`);
  return (data?.query?.search || []).map((hit) => {
    const pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(hit.title)}`;
    return {
      id: `wiki-${hit.pageid}`,
      type: 'article',
      title: hit.title,
      text: stripHTML(hit.snippet),
      attribution: 'Wikipedia',
      sourceUrl: pageUrl,
      // The summary is only fetched for the winning candidate.
      finalize: async (candidate) => {
        const summary = await fetchJSON(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`
        );
        if (!summary?.extract || summary.type === 'disambiguation') return null;
        return {
          id: `wiki-${summary.pageid || hit.pageid}`,
          type: 'article',
          title: summary.title || candidate.title,
          content: summary.extract,
          attribution: 'Wikipedia',
          sourceUrl: summary.content_urls?.desktop?.page || pageUrl
        };
      }
    };
  });
}

async function searchOpenAlex(query) {
  const params = new URLSearchParams({
    search: query,
    filter: 'has_abstract:true',
    'per-page': '10'
  });

  const data = await fetchJSON(`https://api.openalex.org/works?${params}`);
  return (data?.results || [])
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
        text: abstract,
        attribution: [author, venue].filter(Boolean).join(' · ') || 'OpenAlex',
        sourceUrl: work.doi || work.id,
        sourceWeight: 0.85
      };
    })
    .filter(Boolean);
}

async function searchHackerNews(query) {
  const params = new URLSearchParams({ query, tags: 'story', hitsPerPage: '12' });
  const data = await fetchJSON(`https://hn.algolia.com/api/v1/search?${params}`);

  return (data?.hits || [])
    .filter((hit) => hit.title && (hit.url || hit.objectID))
    .map((hit) => {
      let domain = 'Hacker News';
      try {
        if (hit.url) domain = new URL(hit.url).hostname.replace(/^www\./, '');
      } catch {
        // Keep default label
      }
      const storyText = hit.story_text ? stripHTML(hit.story_text) : '';
      return {
        id: `hn-${hit.objectID}`,
        type: 'article',
        title: hit.title,
        content:
          storyText ||
          `Featured story via ${domain} (${hit.points || 0} points, ${hit.num_comments || 0} comments).`,
        text: storyText,
        attribution: domain,
        sourceUrl: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
        sourceWeight: 0.7
      };
    });
}

/**
 * Articles are topic-driven. Every provider is searched with the topic alone;
 * candidates that do not actually mention it are dropped, so the looser sources
 * (OpenAlex, Hacker News) only appear when they have something on-topic.
 * The mood re-ranks what is left.
 */
export async function fetchArticle(ctx) {
  try {
    const wikiQueries = uniqueStrings([quoted(ctx.topic), ctx.topic]);

    const pool = await gather([
      ...wikiQueries.map((q) => () => searchWikipedia(q)),
      () => searchOpenAlex(ctx.topic),
      () => searchHackerNews(ctx.topic)
    ]);

    return await selectBest(pool, ctx, { moodKey: 'textual', minCoverage: 0.5 });
  } catch {
    return null;
  }
}
