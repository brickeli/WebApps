import { state } from '../state/store.js';
import { SLOT_CLASSES } from '../layout/bentoGrid.js';
import { escapeHTML, escapeAttr } from '../utils/dom.js';
import {
  getReadableTextRGB,
  extractDominantRGB,
  syncExtractedPhotoSwatches
} from '../utils/color.js';

export function renderRerollButton(cardId) {
  return `
    <button
      type="button"
      class="reroll-btn"
      data-reroll-id="${escapeAttr(cardId)}"
      aria-label="Reroll card"
      title="Reroll card"
    >
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  `;
}

export function renderPinButton(cardId) {
  const isPinned = Boolean(state.pinnedCards[cardId]);
  const fill = isPinned ? 'currentColor' : 'none';
  return `
    <button
      type="button"
      class="pin-btn"
      data-pin-id="${escapeAttr(cardId)}"
      aria-pressed="${String(isPinned)}"
      aria-label="${isPinned ? 'Unpin card' : 'Pin card'}"
    >
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 17v5M9 3h6l1 7 3 2v2H5v-2l3-2 1-7z"
          fill="${fill}"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  `;
}

export function renderSaveButton(cardId) {
  const isSaved = Boolean(state.savedCards[cardId]);
  const fill = isSaved ? 'currentColor' : 'none';
  return `
    <button
      type="button"
      class="save-btn"
      data-save-id="${escapeAttr(cardId)}"
      aria-pressed="${String(isSaved)}"
      aria-label="${isSaved ? 'Remove saved card' : 'Save card'}"
      title="${isSaved ? 'Saved' : 'Save'}"
    >
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-3.5L6 22V4z"
          fill="${fill}"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  `;
}

export function renderCardActions(cardId, cardType = '') {
  return `
    <div class="card-actions">
      ${cardType !== 'swatch' ? renderRerollButton(cardId) : ''}
      ${renderSaveButton(cardId)}
      ${renderPinButton(cardId)}
    </div>
  `;
}

export function hydratePhotoSwatches(cardEl, imgEl, onSwatchesUpdated) {
  const strip = cardEl.querySelector('.swatch-strip');
  if (!strip || !imgEl) return;

  const applyColors = () => {
    const colors = extractDominantRGB(imgEl, 4);
    if (!colors.length) {
      strip.hidden = true;
      return;
    }

    strip.hidden = false;
    strip.innerHTML = colors
      .map(
        (rgb) => `
          <button
            type="button"
            class="swatch"
            style="--swatch: ${rgb}"
            data-rgb="rgb(${rgb})"
            title="Copy rgb(${rgb})"
            aria-label="Copy color rgb(${rgb})"
          ></button>
        `
      )
      .join('');

    const sourceTitle = cardEl.querySelector('h2')?.textContent || 'Photo Palette';
    const prevIds = state.cards
      .filter((c) => c.type === 'swatch' && c.id.startsWith('swatch-img-'))
      .map((c) => c.id)
      .join('|');

    syncExtractedPhotoSwatches(colors, sourceTitle);

    const nextIds = state.cards
      .filter((c) => c.type === 'swatch' && c.id.startsWith('swatch-img-'))
      .map((c) => c.id)
      .join('|');

    if (prevIds !== nextIds && typeof onSwatchesUpdated === 'function') {
      // A cached image makes this run synchronously while the board is still being
      // built, so re-rendering right here would nest one render inside another.
      queueMicrotask(onSwatchesUpdated);
    }
  };

  if (imgEl.complete && imgEl.naturalWidth > 0) {
    applyColors();
  } else {
    imgEl.addEventListener('load', applyColors, { once: true });
    imgEl.addEventListener('error', () => (strip.hidden = true), { once: true });
  }
}

export function createCardElement(card, { onSwatchesUpdated } = {}) {
  const article = document.createElement('article');
  const spanClass = SLOT_CLASSES[card.slot] || '';
  article.className = `bento-card card-${card.type} ${spanClass}`.trim();
  article.dataset.type = card.type;
  article.dataset.slot = card.slot || 'compact';
  article.dataset.id = card.id;

  const actionMarkup = renderCardActions(card.id, card.type);

  if (card.type === 'photo') {
    article.innerHTML = `
      <img
        src="${escapeAttr(card.mediaUrl)}"
        alt="${escapeAttr(card.title || 'Inspiration photo')}"
        crossorigin="anonymous"
        loading="lazy"
      />
      <div class="card-overlay">
        <div class="card-meta">
          <span class="badge">Photo</span>
          ${actionMarkup}
        </div>
        <div class="photo-footer">
          <div>
            <h2>${escapeHTML(card.title || 'Untitled')}</h2>
            <p class="attribution">${escapeHTML(card.attribution || '')}</p>
          </div>
          <div class="swatch-group">
            <span class="copied-toast" role="status" aria-live="polite" hidden>Copied</span>
            <div class="swatch-strip" aria-label="Extracted color palette" hidden></div>
          </div>
        </div>
      </div>
    `;
    hydratePhotoSwatches(article, article.querySelector('img'), onSwatchesUpdated);
    return article;
  }

  if (card.type === 'gif') {
    article.innerHTML = `
      <img
        src="${escapeAttr(card.mediaUrl)}"
        alt="${escapeAttr(card.title || 'Inspiration GIF')}"
        crossorigin="anonymous"
        loading="lazy"
      />
      <div class="card-overlay">
        <div class="card-meta">
          <span class="badge">GIF</span>
          ${actionMarkup}
        </div>
      </div>
    `;
    return article;
  }

  if (card.type === 'quote') {
    article.innerHTML = `
      <div class="card-meta">
        <span class="badge">Quote</span>
        ${actionMarkup}
      </div>
      <blockquote tabindex="0" aria-label="Quote text">“${escapeHTML(card.content)}”</blockquote>
      <footer class="card-footer">
        <cite>— ${escapeHTML(card.attribution || card.title || 'Unknown')}</cite>
        ${
          card.sourceUrl
            ? `<a href="${escapeAttr(card.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a>`
            : ''
        }
      </footer>
    `;
    return article;
  }

  if (card.type === 'article') {
    article.innerHTML = `
      <div class="card-meta">
        <span class="badge">Article</span>
        ${actionMarkup}
      </div>
      <div class="card-article-body" tabindex="0" aria-label="Article summary">
        <h3>${escapeHTML(card.title)}</h3>
        <p>${escapeHTML(card.content)}</p>
      </div>
      <footer class="card-footer">
        <span class="attribution">${escapeHTML(card.attribution || 'Article')}</span>
        ${
          card.sourceUrl
            ? `<a href="${escapeAttr(card.sourceUrl)}" target="_blank" rel="noopener noreferrer">Read ↗</a>`
            : ''
        }
      </footer>
    `;
    return article;
  }

  if (card.type === 'video') {
    const ytMatch =
      !card.isDirectVideo &&
      String(card.mediaUrl || '').match(/(?:embed\/|v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    const derivedThumb =
      card.posterUrl ||
      card.thumbnailUrl ||
      (ytMatch ? `https://i.ytimg.com/vi/${ytMatch[1]}/hqdefault.jpg` : '');

    if (derivedThumb) {
      article.dataset.thumb = derivedThumb;
    }

    const displayTitle = card.title || 'Untitled Video';
    const mediaMarkup = card.isDirectVideo
      ? `
        <div class="video-frame">
          <video
            src="${escapeAttr(card.mediaUrl)}"
            ${derivedThumb ? `poster="${escapeAttr(derivedThumb)}" crossorigin="anonymous"` : ''}
            controls
            playsinline
            preload="metadata"
          ></video>
        </div>
      `
      : (() => {
          const isFullUrl = card.isEmbedUrl || /^https?:\/\//i.test(card.mediaUrl || '');
          const embedSrc = isFullUrl
            ? card.mediaUrl
            : `https://www.youtube-nocookie.com/embed/${encodeURIComponent(card.mediaUrl)}`;
          return `
            <div class="video-frame">
              <iframe
                src="${escapeAttr(embedSrc)}"
                title="${escapeAttr(displayTitle)}"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen
              ></iframe>
            </div>
          `;
        })();

    article.innerHTML = `
      <div class="card-meta">
        <span class="badge">Video</span>
        ${actionMarkup}
      </div>
      ${mediaMarkup}
      <footer class="card-footer">
        <span class="video-title">${escapeHTML(displayTitle)}</span>
        ${
          card.sourceUrl
            ? `<a href="${escapeAttr(card.sourceUrl)}" target="_blank" rel="noopener noreferrer">Watch ↗</a>`
            : ''
        }
      </footer>
    `;
    return article;
  }

  if (card.type === 'swatch') {
    const rawRgb = card.mediaUrl || '71, 105, 148';
    const fgRgb = getReadableTextRGB(rawRgb);
    article.style.setProperty('--swatch-rgb', rawRgb);
    article.style.setProperty('--swatch-fg', fgRgb);
    article.dataset.rgb = `rgb(${rawRgb})`;
    article.setAttribute('role', 'button');
    article.setAttribute('tabindex', '0');
    article.setAttribute('aria-label', `Copy color rgb(${rawRgb})`);

    article.innerHTML = `
      <div class="swatch-top">
        <span class="swatch-label">${escapeHTML(card.title || 'Palette')}</span>
        ${renderCardActions(card.id, card.type)}
      </div>
      <div class="swatch-bottom">
        <span class="swatch-code">rgb(${escapeHTML(rawRgb)})</span>
      </div>
    `;
    return article;
  }

  return article;
}
