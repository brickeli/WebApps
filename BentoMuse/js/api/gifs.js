import { fetchJSON, pickRandom } from './client.js';
import { gather, selectBest, stripHTML, toText, topicQueries } from './relevance.js';

const COMMONS_HEADERS = {
  'Api-User-Agent': 'BentoMuse/1.0 (https://github.com; zero-backend moodboard)'
};

async function searchCommonsGifs(query, sourceWeight = 1, engineMatch = 0) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} gif`,
    gsrlimit: '25',
    prop: 'imageinfo',
    iiprop: 'url|mime|extmetadata',
    iiurlwidth: '480'
  });

  const data = await fetchJSON(`https://commons.wikimedia.org/w/api.php?${params}`, {
    headers: COMMONS_HEADERS
  });

  return Object.values(data?.query?.pages || {})
    .map((page) => {
      const info = page.imageinfo?.[0];
      const meta = info?.extmetadata || {};
      const mediaUrl = info?.url || info?.thumburl || '';
      const isGif = info?.mime === 'image/gif' || /\.gif(\?|$)/i.test(mediaUrl);
      if (!mediaUrl || !isGif) return null;
      return {
        id: `wm-gif-${page.pageid}`,
        type: 'gif',
        title: (page.title || 'Animated GIF').replace(/^File:/i, '').replace(/\.gif$/i, ''),
        mediaUrl,
        mime: info?.mime || '',
        sourceUrl: `https://commons.wikimedia.org/?curid=${page.pageid}`,
        engineMatch,
        text: stripHTML(
          [meta.ImageDescription?.value, toText(meta.Categories?.value).replace(/\|/g, ' ')].join(' ')
        ),
        sourceWeight
      };
    })
    .filter(Boolean);
}

/**
 * Source priority. Candidates are ranked by relevance score multiplied by these
 * weights, so a higher number means that source wins more often. Giphy is far
 * richer than Wikimedia Commons for animated GIFs, so it is weighted well above it.
 * Set `commons` above `giphy` to prefer Wikimedia instead, or `giphy: 0` to turn it off.
 */
const SOURCE_WEIGHT = { giphy: 2.5, commons: 1, commonsMoodOnly: 0.6 };

async function searchGiphy(query, apiKey) {
  const params = new URLSearchParams({
    api_key: apiKey,
    q: query,
    limit: '25',
    rating: 'pg-13'
  });
  const { data = [] } = await fetchJSON(`https://api.giphy.com/v1/gifs/search?${params}`);

  return data
    .filter((g) => g.images?.downsized?.url || g.images?.original?.url)
    .map((g) => ({
      id: `giphy-${g.id}`,
      type: 'gif',
      title: g.title || query,
      mediaUrl: g.images.downsized?.url || g.images.original.url,
      sourceUrl: g.url,
      text: stripHTML(`${g.slug || ''} ${g.username || ''}`.replace(/-/g, ' ')),
      sourceWeight: SOURCE_WEIGHT.giphy
    }));
}

/**
 * GIFs are the loosest card: a topic match is best, but a GIF that matches the
 * feeling (neon, glitch, mist...) is still on-theme, so mood-only hits are kept
 * at a lower weight instead of falling back to a random unrelated animation.
 */
export async function fetchGif(ctx, apiKey = '') {
  try {
    const moodTerm = pickRandom(ctx.mood.visual);
    const pool = await gather([
      // Giphy's search is fuzzy (it happily returns off-topic GIFs), so its results are
      // not trusted blindly: they must match the topic in their title or tags to count.
      ...(apiKey && SOURCE_WEIGHT.giphy > 0
        ? [
            () => searchGiphy(ctx.topic, apiKey),
            ...(moodTerm ? [() => searchGiphy(`${ctx.topic} ${moodTerm}`, apiKey)] : [])
          ]
        : []),
      ...topicQueries(ctx, moodTerm).map(
        ({ query, engineMatch }) => () =>
          searchCommonsGifs(query, SOURCE_WEIGHT.commons, engineMatch)
      ),
      ...(moodTerm ? [() => searchCommonsGifs(moodTerm, SOURCE_WEIGHT.commonsMoodOnly)] : [])
    ]);

    return await selectBest(pool, ctx, {
      moodKey: 'visual',
      moodWeight: 4,
      accept: (rel) => rel.coverage >= 0.5 || rel.mood > 0
    });
  } catch {
    return null;
  }
}
