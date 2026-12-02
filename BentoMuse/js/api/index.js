import { fetchPhoto } from './photos.js';
import { fetchGif } from './gifs.js';
import { fetchQuote } from './quotes.js';
import { fetchArticle } from './articles.js';
import { fetchVideo } from './videos.js';

export async function fetchInspirationBatch({
  topic = '',
  visualQuery,
  textualQuery,
  activeTypes,
  keys = {}
}) {
  const tasks = [];

  if (activeTypes.includes('photo')) tasks.push(fetchPhoto(visualQuery, topic));
  if (activeTypes.includes('gif')) tasks.push(fetchGif(visualQuery, keys.giphy, topic));
  if (activeTypes.includes('quote')) tasks.push(fetchQuote(textualQuery, topic));
  if (activeTypes.includes('article')) tasks.push(fetchArticle(textualQuery, topic));
  if (activeTypes.includes('video')) tasks.push(fetchVideo(visualQuery, keys.youtube, topic));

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
