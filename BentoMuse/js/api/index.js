import { fetchPhoto } from './photos.js';
import { fetchGif } from './gifs.js';
import { fetchQuote } from './quotes.js';
import { fetchArticle } from './articles.js';
import { fetchVideo } from './videos.js';
import { createSearchContext } from './relevance.js';

/**
 * `feeling` is a MOOD_MAP key. The mood no longer rewrites the search query; it
 * is passed along so each provider can use it to re-rank topic-relevant results.
 * `excludeIds` are cards already on the board (used by reroll to avoid repeats).
 */
export async function fetchInspirationBatch({
  topic = '',
  feeling = '',
  activeTypes,
  keys = {},
  excludeIds = []
}) {
  const ctx = createSearchContext({ topic, feeling, excludeIds });
  const tasks = [];

  if (activeTypes.includes('photo')) tasks.push(fetchPhoto(ctx));
  if (activeTypes.includes('gif')) tasks.push(fetchGif(ctx, keys.giphy));
  if (activeTypes.includes('quote')) tasks.push(fetchQuote(ctx));
  if (activeTypes.includes('article')) tasks.push(fetchArticle(ctx));
  if (activeTypes.includes('video')) tasks.push(fetchVideo(ctx, keys.youtube));

  const results = await Promise.allSettled(tasks);

  return results
    .filter(
      (res) =>
        res.status === 'fulfilled' &&
        res.value &&
        typeof res.value === 'object' &&
        typeof res.value.type === 'string'
    )
    .map((res) => res.value);
}
