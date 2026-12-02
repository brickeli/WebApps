import { fetchJSON, pickRandom, shuffleArray } from './client.js';

async function searchWikimediaPhotos(query) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} filetype:bitmap`,
    gsrlimit: '15',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|mime',
    iiurlwidth: '800'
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

  const candidates = pages
    .map((page) => {
      const info = page.imageinfo?.[0];
      const mediaUrl = info?.thumburl || info?.url || '';
      const rawArtist = info?.extmetadata?.Artist?.value || 'Wikimedia Commons';
      const attribution = rawArtist.replace(/<[^>]*>/g, '').trim();
      return {
        id: `wm-photo-${page.pageid}`,
        type: 'photo',
        title: (page.title || 'Untitled')
          .replace(/^File:/i, '')
          .replace(/\.[^.]+$/, ''),
        mediaUrl,
        attribution: attribution.slice(0, 60) || 'Wikimedia Commons',
        sourceUrl: `https://commons.wikimedia.org/?curid=${page.pageid}`
      };
    })
    .filter((item) => item.mediaUrl && !/\.svg(\?|$)/i.test(item.mediaUrl));

  return pickRandom(candidates);
}

async function searchNasaPhotos(query) {
  const params = new URLSearchParams({
    q: query,
    media_type: 'image'
  });

  const data = await fetchJSON(`https://images-api.nasa.gov/search?${params}`);
  const items = data?.collection?.items || [];

  const candidates = items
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
        sourceUrl: `https://images.nasa.gov/details/${encodeURIComponent(meta.nasa_id)}`
      };
    })
    .filter(Boolean);

  return pickRandom(candidates);
}

export async function fetchPhoto(visualQuery, fallbackTopic = '') {
  const providers = shuffleArray([searchWikimediaPhotos, searchNasaPhotos]);

  try {
    for (const provider of providers) {
      const hit = await provider(visualQuery);
      if (hit) return hit;
    }

    if (fallbackTopic && fallbackTopic !== visualQuery) {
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
