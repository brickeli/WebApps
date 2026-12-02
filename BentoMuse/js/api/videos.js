import { fetchJSON, pickRandom, shuffleArray } from './client.js';

async function searchYouTubeVideo(query, apiKey) {
  if (!apiKey) return null;

  const params = new URLSearchParams({
    part: 'snippet',
    q: query,
    type: 'video',
    videoEmbeddable: 'true',
    safeSearch: 'moderate',
    maxResults: '10',
    key: apiKey
  });

  const data = await fetchJSON(
    `https://www.googleapis.com/youtube/v3/search?${params}`
  );
  const candidates = (data?.items || []).filter((item) => item.id?.videoId);
  const pick = pickRandom(candidates);
  if (!pick) return null;

  const videoId = pick.id.videoId;
  return {
    id: `yt-${videoId}`,
    type: 'video',
    title: pick.snippet?.title || query,
    mediaUrl: videoId,
    isEmbedUrl: false,
    isDirectVideo: false,
    sourceUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`
  };
}

async function searchInternetArchiveVideo(query) {
  const params = new URLSearchParams({
    q: `(${query}) AND mediatype:(movies)`,
    'fl[]': 'identifier,title',
    rows: '12',
    page: '1',
    output: 'json'
  });

  const data = await fetchJSON(
    `https://archive.org/advancedsearch.php?${params}`
  );
  const pick = pickRandom(data?.response?.docs || []);
  if (!pick) return null;

  return {
    id: `ia-${pick.identifier}`,
    type: 'video',
    title: pick.title || query,
    mediaUrl: `https://archive.org/embed/${encodeURIComponent(pick.identifier)}`,
    isEmbedUrl: true,
    isDirectVideo: false,
    sourceUrl: `https://archive.org/details/${encodeURIComponent(pick.identifier)}`
  };
}

async function searchWikimediaVideo(query) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} filetype:video`,
    gsrlimit: '12',
    prop: 'imageinfo',
    iiprop: 'url|mime',
    iiurlwidth: '640'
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
      const videoUrl = info?.url || '';
      const mime = info?.mime || '';
      if (!videoUrl || !/\.(webm|ogv|ogg|mp4)(\?|$)/i.test(videoUrl)) return null;
      return {
        id: `wm-video-${page.pageid}`,
        type: 'video',
        title: (page.title || query)
          .replace(/^File:/i, '')
          .replace(/\.[^.]+$/, ''),
        mediaUrl: videoUrl,
        posterUrl: info?.thumburl || '',
        mimeType: mime.startsWith('video/') ? mime : '',
        isDirectVideo: true,
        sourceUrl: `https://commons.wikimedia.org/?curid=${page.pageid}`
      };
    })
    .filter(Boolean);

  return pickRandom(candidates);
}

async function searchNasaVideo(query) {
  const params = new URLSearchParams({
    q: query,
    media_type: 'video'
  });

  const data = await fetchJSON(`https://images-api.nasa.gov/search?${params}`);
  const items = (data?.collection?.items || []).filter((item) => item.href);
  const pick = pickRandom(items);
  if (!pick) return null;

  const meta = pick.data?.[0];
  const poster = pick.links?.find((l) => l.rel === 'preview')?.href || '';

  const assets = await fetchJSON(pick.href.replace(/^http:/, 'https:'));
  if (!Array.isArray(assets)) return null;

  const mp4Url =
    assets.find((u) => /~medium\.mp4$/i.test(u)) ||
    assets.find((u) => /~small\.mp4$/i.test(u)) ||
    assets.find((u) => /\.mp4$/i.test(u));

  if (!mp4Url) return null;

  return {
    id: `nasa-vid-${meta?.nasa_id || Date.now()}`,
    type: 'video',
    title: meta?.title || query,
    mediaUrl: mp4Url.replace(/^http:/, 'https:'),
    posterUrl: poster,
    mimeType: 'video/mp4',
    isDirectVideo: true,
    sourceUrl: meta?.nasa_id
      ? `https://images.nasa.gov/details/${encodeURIComponent(meta.nasa_id)}`
      : ''
  };
}

export async function fetchVideo(visualQuery, apiKey = '', fallbackTopic = '') {
  try {
    const ytHit = await searchYouTubeVideo(visualQuery, apiKey);
    if (ytHit) return ytHit;

    const providers = shuffleArray([
      searchWikimediaVideo,
      searchInternetArchiveVideo,
      searchNasaVideo
    ]);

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
