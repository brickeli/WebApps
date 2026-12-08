import { fetchJSON } from './client.js';
import { stripHTML, toText } from './relevance.js';

/**
 * Open-access museum collections (no API key). Both return artworks that are free to
 * reuse: Art Institute of Chicago (public domain filter) and Cleveland Museum of Art (CC0).
 * Museum records describe subjects and styles rather than moods, so these are searched
 * with the topic only; the scorer still checks that the topic appears in the record.
 */

const ARTIC_API = 'https://api.artic.edu/api/v1/artworks/search';
const ARTIC_IIIF_FALLBACK = 'https://www.artic.edu/iiif/2';
const CLEVELAND_API = 'https://openaccess-api.clevelandart.org/api/artworks/';

export async function searchArtic(query, sourceWeight = 1) {
  const params = new URLSearchParams({
    q: query,
    limit: '25',
    fields: [
      'id',
      'title',
      'artist_display',
      'image_id',
      'thumbnail',
      'subject_titles',
      'term_titles',
      'style_title',
      'classification_titles',
      'short_description'
    ].join(',')
  });
  params.set('query[term][is_public_domain]', 'true');

  const data = await fetchJSON(`${ARTIC_API}?${params}`);
  const iiif = data?.config?.iiif_url || ARTIC_IIIF_FALLBACK;

  return (data?.data || [])
    .filter((art) => art.image_id)
    .map((art) => ({
      id: `artic-${art.id}`,
      type: 'photo',
      title: art.title || 'Untitled',
      mediaUrl: `${iiif}/${art.image_id}/full/843,/0/default.jpg`,
      attribution: (stripHTML((art.artist_display || '').split('\n')[0]) || 'Art Institute of Chicago').slice(0, 60),
      sourceUrl: `https://www.artic.edu/artworks/${art.id}`,
      text: stripHTML(
        [
          art.thumbnail?.alt_text,
          art.short_description,
          toText(art.subject_titles),
          toText(art.term_titles),
          art.style_title,
          toText(art.classification_titles)
        ].join(' ')
      ),
      sourceWeight
    }));
}

export async function searchCleveland(query, sourceWeight = 1) {
  const params = new URLSearchParams({
    q: query,
    cc0: '1',
    has_image: '1',
    limit: '25',
    fields: 'id,title,creators,images,url,description,tombstone,technique,type,culture'
  });

  const data = await fetchJSON(`${CLEVELAND_API}?${params}`);

  return (data?.data || [])
    .filter((art) => art.images?.web?.url)
    .map((art) => ({
      id: `cma-${art.id}`,
      type: 'photo',
      title: art.title || 'Untitled',
      mediaUrl: art.images.web.url,
      attribution: (art.creators?.[0]?.description || 'Cleveland Museum of Art').split('\n')[0].slice(0, 60),
      sourceUrl: art.url || `https://www.clevelandart.org/art/${art.id}`,
      text: stripHTML(
        [art.description, art.technique, art.type, art.culture].filter(Boolean).join(' ')
      ),
      sourceWeight
    }));
}
