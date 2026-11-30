// shared/js/seo.js
// Everything about a page's <head> that is not a stylesheet: page text, social-sharing tags, analytics.
//  - PAGES below is the single source of truth for every page's title, description and sharing text.
//  - Games and the hub call initHead('<page>') at runtime.
//  - `node tools/sync-head.mjs` copies the same text into each index.html (crawlers and link previews
//    read the static HTML), and tests/head.test.mjs fails if the two ever drift apart.
// Edit the wording in PAGES, then run the sync script.
const DEFAULTS = {
    siteName: 'GridWork',
    author: 'Brickeli',
    authorUrl: 'https://hennessyshane.com/',
    ogImageAlt: 'GridWork responsive logic puzzle interface in high-contrast dark and light themes'
};

function upsertMeta(attrName, attrValue, content, extraAttrs = {}) {
    if (!content) return;
    let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
    if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrValue);
        document.head.appendChild(el);
    }
    el.setAttribute('content', content);
    for (const [key, val] of Object.entries(extraAttrs)) {
        el.setAttribute(key, val);
    }
}

function upsertLink(rel, href) {
    if (!href) return;
    let el = document.head.querySelector(`link[rel="${rel}"]`);
    if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', rel);
        document.head.appendChild(el);
    }
    el.setAttribute('href', href);
}

function upsertJsonLd(schema) {
    let ldScript = document.head.querySelector('script[type="application/ld+json"]');
    if (!ldScript) {
        ldScript = document.createElement('script');
        ldScript.type = 'application/ld+json';
        document.head.appendChild(ldScript);
    }
    ldScript.textContent = JSON.stringify(schema);
}

export function applySEO(config) {
    const data = { ...DEFAULTS, ...config };
    const socialTitle = data.ogTitle || data.title;
    const socialDesc = data.ogDescription || data.description;

    document.title = data.title;
    upsertLink('canonical', data.baseUrl);

    const metaTags = [
        // Standard SEO & Mobile Theme
        ['name', 'description', data.description],
        ['name', 'keywords', data.keywords],
        ['name', 'author', data.author],
        ['name', 'robots', 'index, follow'],
        ['name', 'apple-mobile-web-app-title', data.siteName],
        ['name', 'theme-color', '#f8fafc', { media: '(prefers-color-scheme: light)' }],
        ['name', 'theme-color', '#0f172a', { media: '(prefers-color-scheme: dark)' }],

        // Open Graph
        ['property', 'og:type', 'website'],
        ['property', 'og:site_name', data.siteName],
        ['property', 'og:title', socialTitle],
        ['property', 'og:description', socialDesc],
        ['property', 'og:url', data.baseUrl],
        ...(data.ogImage ? [
            ['property', 'og:image', data.ogImage],
            ['property', 'og:image:width', '1200'],
            ['property', 'og:image:height', '630'],
            ['property', 'og:image:alt', data.ogImageAlt]
        ] : []),

        // Twitter / X Cards
        ['name', 'twitter:card', 'summary_large_image'],
        ['name', 'twitter:title', socialTitle],
        ['name', 'twitter:description', socialDesc],
        ...(data.ogImage ? [
            ['name', 'twitter:image', data.ogImage],
            ['name', 'twitter:image:alt', data.ogImageAlt]
        ] : [])
    ];

    metaTags.forEach(args => upsertMeta(...args));

    upsertJsonLd({
        '@context': 'https://schema.org',
        '@type': data.schemaType || 'WebApplication',
        name: data.appName || data.siteName,
        alternateName: data.title,
        url: data.baseUrl,
        description: data.description,
        applicationCategory: 'GameApplication',
        genre: 'Logic Puzzle',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        author: { '@type': 'Person', name: data.author, url: data.authorUrl }
    });
}

// --- Page text -------------------------------------------------------------------------------
const BASE = 'https://brickeli.github.io/WebApps/GridWork/';

export const PAGES = {
    hub: {
        path: '',
        file: 'index.html',
        appName: 'GridWork — Pure Logic Puzzle Suite',
        title: 'GridWork — Pure Logic Sudoku, Nonograms, Hitori & KenKen',
        ogTitle: 'GridWork — Pure Logic Puzzle Suite',
        description: 'A collection of free, accessible, zero-guess browser logic puzzles including 9×9 Sudoku, Nonograms, Hitori, and KenKen.',
        keywords: 'GridWork, logic puzzles, pure logic Sudoku, Nonograms, Picross, Hitori, KenKen, Calcudoku, free browser games, accessible web apps',
        image: 'og-gridwork.png',
        imageAlt: 'GridWork pure logic puzzle hub featuring Sudoku, Nonograms, Hitori, and KenKen'
    },
    sudoku: {
        path: 'sudoku/',
        file: 'sudoku/index.html',
        appName: 'GridWork Sudoku',
        title: 'GridWork — Pure Logic Sudoku | Free No-Guess 9×9 Puzzle',
        ogTitle: 'GridWork — Pure Logic Sudoku',
        description: 'Play GridWork Sudoku, a free, responsive 9×9 web app engineered with unique-solution carving, human-technique difficulty grading, Auto Notes, and zero trial-and-error guessing.',
        ogDescription: 'No-guess 9×9 Sudoku engineered with unique-solution board carving, Auto Notes, and five human-graded difficulty tiers.',
        keywords: 'GridWork, Sudoku, pure logic Sudoku, no-guess Sudoku, free online Sudoku, responsive Sudoku, daily logic puzzle',
        image: 'og-sudoku.png',
        imageAlt: 'GridWork responsive 9x9 Sudoku board interface in high-contrast dark and light themes'
    },
    kenken: {
        path: 'kenken/',
        file: 'kenken/index.html',
        appName: 'GridWork KenKen',
        title: 'GridWork — Pure Logic KenKen | Free No-Guess Math & Logic Grid Puzzle',
        ogTitle: 'GridWork — Pure Logic KenKen',
        description: 'Play GridWork KenKen, a free, responsive arithmetic logic puzzle engineered with unique-solution cage generation, candidate notes, keyboard navigation, and zero guessing.',
        ogDescription: 'No-guess KenKen engineered with unique-solution cage verification, pencil notes, and high-contrast dark and light themes.',
        keywords: 'GridWork, KenKen, Calcudoku, Mathdoku, pure logic KenKen, no-guess KenKen, free online KenKen',
        image: 'og-kenken.png',
        imageAlt: 'GridWork responsive KenKen math and logic grid interface in high-contrast dark and light themes'
    },
    hitori: {
        path: 'hitori/',
        file: 'hitori/index.html',
        appName: 'GridWork Hitori',
        title: 'GridWork — Pure Logic Hitori | Free No-Guess Number Shading Puzzle',
        ogTitle: 'GridWork — Pure Logic Hitori',
        description: 'Play GridWork Hitori, a free, responsive logic puzzle engineered with connectivity-verified generation, keyboard navigation, and zero trial-and-error guessing.',
        ogDescription: 'No-guess Hitori engineered with deterministic elimination, single-region connectivity checks, and high-contrast dark and light themes.',
        keywords: 'GridWork, Hitori, pure logic Hitori, no-guess Hitori, free online Hitori, responsive logic puzzle',
        image: 'og-hitori.png',
        imageAlt: 'GridWork responsive Hitori grid interface in high-contrast dark and light themes'
    },
    nonograms: {
        path: 'nonograms/',
        file: 'nonograms/index.html',
        appName: 'GridWork Nonograms',
        title: 'GridWork — Pure Logic Nonograms | Free No-Guess Picross Puzzle',
        ogTitle: 'GridWork — Pure Logic Nonograms',
        description: 'Play GridWork Nonograms, a free, responsive logic picture puzzle engineered with line-deduction verification, keyboard navigation, and zero guessing.',
        ogDescription: 'No-guess Nonograms engineered with line-deduction verification, Pixel Art mode, and high-contrast dark and light themes.',
        keywords: 'GridWork, Nonograms, Picross, Griddlers, pure logic Nonograms, no-guess Nonograms, free online Nonograms',
        image: 'og-nonograms.png',
        imageAlt: 'GridWork responsive Nonograms grid interface in high-contrast dark and light themes'
    }
};

/** The object applySEO() expects for one page. */
export function seoConfig(page) {
    const p = PAGES[page];
    return {
        siteName: 'GridWork',
        appName: p.appName,
        title: p.title,
        ogTitle: p.ogTitle,
        description: p.description,
        ogDescription: p.ogDescription,
        keywords: p.keywords,
        baseUrl: BASE + p.path,
        ogImage: `${BASE}shared/assets/${p.image}`,
        ogImageAlt: p.imageAlt
    };
}

/** One call per page: page text for search and sharing, plus analytics. */
export function initHead(page) {
    applySEO(seoConfig(page));
}
