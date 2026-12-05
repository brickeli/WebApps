import { getMoodTerms } from '../data/moods.js';

/**
 * Shared relevance helpers.
 *
 * Providers no longer pick a random hit from the first source that answers.
 * Each provider returns a pool of candidates ({ id, type, title, text, ... });
 * the pool is scored against the topic (and re-ranked by the mood), weak
 * candidates are dropped, and one is chosen with a weighted draw from the top.
 */

const STOPWORDS = new Set([
  'a', 'an', 'and', 'the', 'of', 'in', 'on', 'for', 'to', 'with', 'at', 'by',
  'from', 'is', 'are', 'as', 'or', 'its', 'it', 'be'
]);

export function stripHTML(value = '') {
  return String(value)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z]+;|&#\d+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(text) {
  return stripHTML(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ')
    .filter((token) => token && !STOPWORDS.has(token));
}

/** Light stemmer: enough to match cities/city and plurals, nothing fancy. */
export function stem(word) {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (
    word.length > 3 &&
    word.endsWith('s') &&
    !word.endsWith('ss') &&
    !word.endsWith('us') &&
    !word.endsWith('is')
  ) {
    return word.slice(0, -1);
  }
  return word;
}

/** modernism ~ modernist, architecture ~ architectural (long shared prefix). */
function stemsMatch(a, b) {
  if (a === b) return true;
  const shortest = Math.min(a.length, b.length);
  if (shortest < 6) return false;
  let shared = 0;
  while (shared < shortest && a[shared] === b[shared]) shared++;
  return shared >= Math.max(6, shortest - 2);
}

function stemSet(text) {
  return new Set(tokenize(text).map(stem));
}

function hasStem(set, target) {
  if (set.has(target)) return true;
  if (target.length < 6) return false;
  for (const candidate of set) {
    if (stemsMatch(candidate, target)) return true;
  }
  return false;
}

export function quoted(topic) {
  return `"${String(topic || '').replace(/"/g, '').trim()}"`;
}

/**
 * Queries for the image-like sources. A quoted phrase that the engine matched is
 * strong evidence of relevance; topic plus a mood word (all words required) is
 * weaker but still on-topic. Candidates from these queries carry that as
 * `engineMatch`, which the scorer treats as a floor on topic coverage.
 */
export function topicQueries(ctx, moodTerm) {
  return [
    { query: quoted(ctx.topic), engineMatch: 0.7 },
    ...(moodTerm ? [{ query: `${ctx.topic} ${moodTerm}`, engineMatch: 0.55 }] : [])
  ];
}

export function uniqueStrings(values) {
  return [...new Set(values.filter(Boolean))];
}

export function uniqueBy(items, keyFn) {
  const seen = new Set();
  return items.filter((item) => {
    const key = keyFn(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function toText(value) {
  if (Array.isArray(value)) return value.join(' ');
  return value == null ? '' : String(value);
}

/**
 * Everything a provider needs to know about the request. Longer topic words
 * carry more weight, so "Solarpunk" matters more than "Cities".
 */
export function createSearchContext({ topic = '', feeling = '', excludeIds = [] } = {}) {
  const clean = String(topic).trim();
  const words = [...new Set(tokenize(clean))];
  const topicTerms = [...new Set(words.map(stem))].map((s) => ({
    stem: s,
    weight: Math.max(3, s.length)
  }));

  return {
    topic: clean,
    phrase: tokenize(clean).join(' '),
    topicWords: words,
    topicTerms,
    totalWeight: topicTerms.reduce((sum, t) => sum + t.weight, 0),
    mood: getMoodTerms(feeling),
    exclude: new Set(excludeIds)
  };
}

/**
 * Scores one candidate.
 *  coverage      weighted share of topic words found (title counts fully, text 60%)
 *  bodyCoverage  weighted share of topic words found in the text alone
 *  mood          how many of the mood's terms appear (re-rank signal)
 */
export function scoreCandidate(
  candidate,
  ctx,
  { moodKey = 'visual', moodWeight = 2, moodInTitle = true } = {}
) {
  const titleStems = stemSet(candidate.title);
  const bodyStems = stemSet(candidate.text);

  let hit = 0;
  let bodyHit = 0;
  for (const { stem: s, weight } of ctx.topicTerms) {
    const inBody = hasStem(bodyStems, s);
    if (inBody) bodyHit += weight;
    if (hasStem(titleStems, s)) hit += weight;
    else if (inBody) hit += weight * 0.6;
  }
  const total = ctx.totalWeight || 1;
  let coverage = ctx.totalWeight ? hit / total : 1;
  // The search engine matched on text we cannot see (captions, structured data),
  // so trust that match instead of discarding results it deliberately returned.
  if (candidate.engineMatch) coverage = Math.max(coverage, candidate.engineMatch);
  const bodyCoverage = bodyHit / total;

  let phrase = 0;
  if (ctx.topicTerms.length > 1 && ctx.phrase) {
    if (tokenize(candidate.title).join(' ').includes(ctx.phrase)) phrase = 1;
    else if (tokenize(candidate.text).join(' ').includes(ctx.phrase)) phrase = 0.6;
  }

  let moodHits = 0;
  for (const term of ctx.mood[moodKey] || []) {
    const parts = tokenize(term).map(stem);
    const found = (p) => hasStem(bodyStems, p) || (moodInTitle && hasStem(titleStems, p));
    if (parts.length && parts.every(found)) {
      moodHits++;
    }
  }
  const mood = Math.min(1, moodHits / 2);

  // A weak partial match (one generic word of a longer topic) must not outrank a
  // candidate that genuinely fits the mood, so it only counts for a little.
  const topicSignal = coverage >= 0.5 ? coverage : coverage * 0.3;
  const score =
    (topicSignal * 10 + bodyCoverage * 2 * (coverage >= 0.5 ? 1 : 0) + phrase * 3 + mood * moodWeight) *
    (candidate.sourceWeight ?? 1);

  return { score, coverage, bodyCoverage, mood: moodHits };
}

export function rankCandidates(
  candidates,
  ctx,
  { moodKey, moodWeight, moodInTitle, minCoverage = 0.5, accept, ignoreExclude = false } = {}
) {
  const isRelevant =
    accept || ((rel) => rel.coverage >= minCoverage);
  const seen = new Set();
  const ranked = [];

  for (const candidate of candidates) {
    if (!candidate || !candidate.id || seen.has(candidate.id)) continue;
    seen.add(candidate.id);
    if (!ignoreExclude && ctx.exclude.has(candidate.id)) continue;

    const rel = scoreCandidate(candidate, ctx, { moodKey, moodWeight, moodInTitle });
    if (isRelevant(rel, candidate)) ranked.push({ ...candidate, rel });
  }

  return ranked.sort((a, b) => b.rel.score - a.rel.score);
}

/** Weighted draw from the best few: varied between runs, never from the junk tail. */
export function pickWeighted(ranked, { top = 5, power = 2 } = {}) {
  const pool = ranked.slice(0, top);
  if (!pool.length) return null;
  const weights = pool.map((c) => Math.max(0.01, c.rel.score) ** power);
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function toCard(candidate) {
  // eslint-disable-next-line no-unused-vars
  const { text, sourceWeight, rel, finalize, ...card } = candidate;
  return card;
}

/**
 * Ranks the pool, draws one candidate and returns it as a card. A candidate may
 * carry `finalize()` for work that is only worth doing for the winner (fetching
 * a summary, resolving a video file); if that fails the next draw is tried.
 * Returns null when nothing relevant is in the pool.
 */
export async function selectBest(candidates, ctx, options = {}) {
  let ranked = rankCandidates(candidates, ctx, options);
  if (!ranked.length && ctx.exclude.size) {
    // Everything relevant was already on the board; allow a repeat over nothing.
    ranked = rankCandidates(candidates, ctx, { ...options, ignoreExclude: true });
  }

  while (ranked.length) {
    const pick = pickWeighted(ranked, options);
    ranked = ranked.filter((c) => c !== pick);
    try {
      const result = pick.finalize ? await pick.finalize(pick) : pick;
      if (result) return toCard(result);
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/** Runs searches in parallel; a failing source just contributes nothing. */
export async function gather(tasks) {
  const settled = await Promise.allSettled(tasks.map((task) => task()));
  return settled.flatMap((r) =>
    r.status === 'fulfilled' && Array.isArray(r.value) ? r.value : []
  );
}
