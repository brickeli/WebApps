import { fetchJSON, pickRandom } from './client.js';

async function searchWikimediaGifs(query, limit = 15) {
  const cleanQuery = String(query || '').trim();
  if (!cleanQuery) return null;

  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${cleanQuery} gif`,
    gsrlimit: String(limit),
    prop: 'imageinfo',
    iiprop: 'url|mime',
    iiurlwidth: '480'
  });

  const data = await fetchJSON(
    `https://commons.wikimedia.org/w/api.php?${params}`,
    {
      headers: {
        'Api-User-Agent': 'BentoMuse/1.0 (https://github.com; zero-backend moodboard)'
      }
    }
  );
  const pages = Object.values(data?.query?.pages || {});

  const gifCandidates = pages
    .map((page) => {
      const info = page.imageinfo?.[0];
      const mediaUrl = info?.url || info?.thumburl || '';
      return {
        id: `wm-gif-${page.pageid}`,
        type: 'gif',
        title: (page.title || 'Animated GIF')
          .replace(/^File:/i, '')
          .replace(/\.gif$/i, ''),
        mediaUrl,
        mime: info?.mime || '',
        sourceUrl: `https://commons.wikimedia.org/?curid=${page.pageid}`
      };
    })
    .filter(
      (item) =>
        item.mediaUrl &&
        (item.mime === 'image/gif' || /\.gif(\?|$)/i.test(item.mediaUrl))
    );

  return pickRandom(gifCandidates);
}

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

export async function fetchGif(visualQuery, apiKey = '', fallbackTopic = '') {
  try {
    if (apiKey) {
      const params = new URLSearchParams({
        api_key: apiKey,
        q: visualQuery,
        limit: '12',
        rating: 'pg-13'
      });
      const { data = [] } = await fetchJSON(
        `https://api.giphy.com/v1/gifs/search?${params}`
      );
      const usable = data.filter(
        (g) => g.images?.downsized?.url || g.images?.original?.url
      );
      const pick = pickRandom(usable);
      if (pick) {
        return {
          id: `giphy-${pick.id}`,
          type: 'gif',
          title: pick.title || visualQuery,
          mediaUrl: pick.images.downsized?.url || pick.images.original.url,
          sourceUrl: pick.url
        };
      }
    }

    const directHit =
      (await searchWikimediaGifs(visualQuery)) ||
      (fallbackTopic ? await searchWikimediaGifs(fallbackTopic) : null);

    if (directHit) return directHit;

    for (const word of getTopicFallbackWords(fallbackTopic)) {
      const wordHit = await searchWikimediaGifs(word);
      if (wordHit) return wordHit;
    }

    return await searchWikimediaGifs('animation');
  } catch {
    return null;
  }
}
