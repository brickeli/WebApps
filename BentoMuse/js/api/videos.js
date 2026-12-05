import { fetchJSON, pickRandom } from './client.js';
import { gather, selectBest, stripHTML, toText, topicQueries } from './relevance.js';

const COMMONS_HEADERS = {
  'Api-User-Agent': 'BentoMuse/1.0 (https://github.com; zero-backend moodboard)'
};

async function searchYouTubeVideo(query, apiKey) {
  if (!apiKey) return [];

  const params = new URLSearchParams({
    part: 'snippet',
    q: query,
    type: 'video',
    videoEmbeddable: 'true',
    safeSearch: 'moderate',
    maxResults: '15',
    key: apiKey
  });

  const data = await fetchJSON(`https://www.googleapis.com/youtube/v3/search?${params}`);
  return (data?.items || [])
    .filter((item) => item.id?.videoId)
    .map((item) => ({
      id: `yt-${item.id.videoId}`,
      type: 'video',
      title: item.snippet?.title || query,
      mediaUrl: item.id.videoId,
      isEmbedUrl: false,
      isDirectVideo: false,
      sourceUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(item.id.videoId)}`,
      text: stripHTML(`${item.snippet?.description || ''} ${item.snippet?.channelTitle || ''}`),
      sourceWeight: 1.2
    }));
}

async function searchInternetArchiveVideo(query, engineMatch = 0) {
  const params = new URLSearchParams({
    q: `(${query}) AND mediatype:(movies)`,
    rows: '20',
    page: '1',
    output: 'json'
  });
  ['identifier', 'title', 'description', 'subject'].forEach((f) => params.append('fl[]', f));
  params.append('sort[]', 'downloads desc');

  const data = await fetchJSON(`https://archive.org/advancedsearch.php?${params}`);
  return (data?.response?.docs || [])
    .filter((doc) => doc.identifier)
    .map((doc) => ({
      id: `ia-${doc.identifier}`,
      type: 'video',
      title: doc.title || query,
      mediaUrl: `https://archive.org/embed/${encodeURIComponent(doc.identifier)}`,
      isEmbedUrl: true,
      isDirectVideo: false,
      sourceUrl: `https://archive.org/details/${encodeURIComponent(doc.identifier)}`,
      text: stripHTML(`${toText(doc.description)} ${toText(doc.subject)}`),
      engineMatch,
      sourceWeight: 0.9
    }));
}

async function searchCommonsVideo(query, engineMatch = 0) {
  const params = new URLSearchParams({
    action: 'query',
    format: 'json',
    origin: '*',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} filetype:video`,
    gsrlimit: '20',
    prop: 'imageinfo',
    iiprop: 'url|mime|extmetadata',
    iiurlwidth: '640'
  });

  const data = await fetchJSON(`https://commons.wikimedia.org/w/api.php?${params}`, {
    headers: COMMONS_HEADERS
  });

  return Object.values(data?.query?.pages || {})
    .map((page) => {
      const info = page.imageinfo?.[0];
      const meta = info?.extmetadata || {};
      const videoUrl = info?.url || '';
      const mime = info?.mime || '';
      if (!videoUrl || !/\.(webm|ogv|ogg|mp4)(\?|$)/i.test(videoUrl)) return null;
      return {
        id: `wm-video-${page.pageid}`,
        type: 'video',
        title: (page.title || query).replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
        mediaUrl: videoUrl,
        posterUrl: info?.thumburl || '',
        mimeType: mime.startsWith('video/') ? mime : '',
        isDirectVideo: true,
        sourceUrl: `https://commons.wikimedia.org/?curid=${page.pageid}`,
        engineMatch,
        text: stripHTML(
          [meta.ImageDescription?.value, toText(meta.Categories?.value).replace(/\|/g, ' ')].join(' ')
        )
      };
    })
    .filter(Boolean);
}

async function searchNasaVideo(query) {
  const params = new URLSearchParams({ q: query, media_type: 'video' });
  const data = await fetchJSON(`https://images-api.nasa.gov/search?${params}`);

  return (data?.collection?.items || [])
    .filter((item) => item.href && item.data?.[0])
    .map((item) => {
      const meta = item.data[0];
      const poster = item.links?.find((l) => l.rel === 'preview')?.href || '';
      return {
        id: `nasa-vid-${meta.nasa_id}`,
        type: 'video',
        title: meta.title || query,
        text: stripHTML(`${meta.description || ''} ${toText(meta.keywords)}`),
        sourceWeight: 0.9,
        // Resolving the MP4 costs a request, so it only happens for the winner.
        finalize: async () => {
          const assets = await fetchJSON(item.href.replace(/^http:/, 'https:'));
          if (!Array.isArray(assets)) return null;
          const mp4Url =
            assets.find((u) => /~medium\.mp4$/i.test(u)) ||
            assets.find((u) => /~small\.mp4$/i.test(u)) ||
            assets.find((u) => /\.mp4$/i.test(u));
          if (!mp4Url) return null;
          return {
            id: `nasa-vid-${meta.nasa_id}`,
            type: 'video',
            title: meta.title || query,
            mediaUrl: mp4Url.replace(/^http:/, 'https:'),
            posterUrl: poster,
            mimeType: 'video/mp4',
            isDirectVideo: true,
            sourceUrl: `https://images.nasa.gov/details/${encodeURIComponent(meta.nasa_id)}`
          };
        }
      };
    });
}

/** Video is topic-driven. Better no video than an unrelated one. */
export async function fetchVideo(ctx, apiKey = '') {
  try {
    const moodTerm = pickRandom(ctx.mood.visual);
    const queries = topicQueries(ctx, moodTerm);

    const pool = await gather([
      () => searchYouTubeVideo(moodTerm ? `${ctx.topic} ${moodTerm}` : ctx.topic, apiKey),
      ...queries.map(({ query, engineMatch }) => () => searchCommonsVideo(query, engineMatch)),
      // Internet Archive's handling of unquoted words is unreliable, so only its
      // exact-phrase query is trusted as an engine match.
      ...queries.map(({ query, engineMatch }, i) => () =>
        searchInternetArchiveVideo(query, i === 0 ? engineMatch : 0)
      ),
      () => searchNasaVideo(ctx.topic)
    ]);

    return await selectBest(pool, ctx, { moodKey: 'visual', minCoverage: 0.5 });
  } catch {
    return null;
  }
}
