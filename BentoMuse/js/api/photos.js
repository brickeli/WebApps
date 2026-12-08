import { fetchJSON, pickRandom } from './client.js';
import { searchArtic, searchCleveland } from './museums.js';
import { gather, selectBest, stripHTML, toText, topicQueries } from './relevance.js';

const COMMONS_HEADERS = {
  'Api-User-Agent': 'BentoMuse/1.0 (https://github.com; zero-backend moodboard)'
};
const MIN_WIDTH = 600;

/**
 * Source priority for photos: relevance score is multiplied by these, so a higher
 * number wins more often. Set a source to 0 to turn it off.
 */
const SOURCE_WEIGHT = { commons: 1, nasa: 0.9, artic: 1, cleveland: 1 };

async function searchCommonsPhotos(query, engineMatch = 0) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} filetype:bitmap`,
    gsrlimit: '30',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|mime|size',
    iiurlwidth: '800'
  });

  const data = await fetchJSON(`https://commons.wikimedia.org/w/api.php?${params}`, {
    headers: COMMONS_HEADERS
  });

  return Object.values(data?.query?.pages || {})
    .map((page) => {
      const info = page.imageinfo?.[0];
      const meta = info?.extmetadata || {};
      const mediaUrl = info?.thumburl || info?.url || '';
      if (!mediaUrl || /\.svg(\?|$)/i.test(mediaUrl)) return null;
      if (info?.width && info.width < MIN_WIDTH) return null; // skip tiny images

      const attribution = stripHTML(meta.Artist?.value || 'Wikimedia Commons');
      return {
        id: `wm-photo-${page.pageid}`,
        type: 'photo',
        title: (page.title || 'Untitled').replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
        mediaUrl,
        attribution: attribution.slice(0, 60) || 'Wikimedia Commons',
        sourceUrl: `https://commons.wikimedia.org/?curid=${page.pageid}`,
        engineMatch,
        text: stripHTML(
          [
            meta.ImageDescription?.value,
            meta.ObjectName?.value,
            toText(meta.Categories?.value).replace(/\|/g, ' ')
          ].join(' ')
        )
      };
    })
    .filter(Boolean);
}

async function searchNasaPhotos(query) {
  const params = new URLSearchParams({ q: query, media_type: 'image' });
  const data = await fetchJSON(`https://images-api.nasa.gov/search?${params}`);

  return (data?.collection?.items || [])
    .map((item) => {
      const meta = item.data?.[0];
      const link = item.links?.find((l) => l.rel === 'preview' && l.href);
      if (!meta || !link) return null;
      return {
        id: `nasa-${meta.nasa_id}`,
        type: 'photo',
        title: meta.title || 'NASA Imagery',
        mediaUrl: link.href,
        attribution: meta.center ? `NASA / ${meta.center}` : 'NASA',
        sourceUrl: `https://images.nasa.gov/details/${encodeURIComponent(meta.nasa_id)}`,
        text: stripHTML(`${meta.description || ''} ${toText(meta.keywords)}`),
        sourceWeight: SOURCE_WEIGHT.nasa
      };
    })
    .filter(Boolean);
}

/**
 * Photos are topic-driven: the topic is searched as an exact phrase and, with a
 * mood word, as a looser query so the feeling still shapes the pool. Relevance
 * to the topic decides what is shown; the mood only re-ranks.
 */
export async function fetchPhoto(ctx) {
  try {
    const moodTerm = pickRandom(ctx.mood.visual);
    const pool = await gather([
      ...topicQueries(ctx, moodTerm).map(
        ({ query, engineMatch }) => () => searchCommonsPhotos(query, engineMatch)
      ),
      ...(SOURCE_WEIGHT.nasa > 0 ? [() => searchNasaPhotos(ctx.topic)] : []),
      ...(SOURCE_WEIGHT.artic > 0 ? [() => searchArtic(ctx.topic, SOURCE_WEIGHT.artic)] : []),
      ...(SOURCE_WEIGHT.cleveland > 0
        ? [() => searchCleveland(ctx.topic, SOURCE_WEIGHT.cleveland)]
        : [])
    ]);

    return await selectBest(pool, ctx, { moodKey: 'visual', minCoverage: 0.5 });
  } catch {
    return null;
  }
}
