/**
 * Weighted Cumulative Distribution Function (CDF) Sampler
 * Supports inverse-power tail flattening via outlierMultiplier (lambda).
 */
export class WeightedSampler {
  /**
   * @param {Record<string, number>} weightMap - Key-value pairs of outcomes and relative weights
   */
  constructor(weightMap) {
    const entries = Object.entries(weightMap).filter(([, weight]) => weight > 0);
    if (entries.length === 0) {
      throw new Error('WeightedSampler requires at least one positive weight.');
    }

    this.keys = [];
    this.cdf = [];
    let cumulative = 0;

    for (const [key, weight] of entries) {
      this.keys.push(key);
      cumulative += weight;
      this.cdf.push(cumulative);
    }

    // Normalize to [0, 1]
    this.cdf = this.cdf.map((val) => val / cumulative);
  }

  /**
   * @param {number} outlierMultiplier - 1.0 = natural weights; >1.0 = flattens toward rare tail options
   * @param {function(): number} rng - Optional seeded PRNG returning [0, 1)
   * @returns {string} Sampled key
   */
  sample(outlierMultiplier = 1.0, rng = Math.random) {
    let u = rng();

    // Shift uniform draw toward upper tail when outlierMultiplier > 1.0
    // Assumes keys are ordered from most common to rarest, or redistributes tail mass
    if (outlierMultiplier !== 1.0 && outlierMultiplier > 0) {
      u = Math.pow(u, 1.0 / outlierMultiplier);
    }

    const index = this.cdf.findIndex((threshold) => u <= threshold);
    return this.keys[index !== -1 ? index : this.keys.length - 1];
  }
}

/**
 * Helper to sort weights descending before building a sampler so that
 * outlierMultiplier > 1.0 consistently boosts rare edge cases in the upper tail.
 */
export function createTailAwareSampler(weightMap) {
  const sortedEntries = Object.entries(weightMap).sort((a, b) => b[1] - a[1]);
  return new WeightedSampler(Object.fromEntries(sortedEntries));
}

/**
 * Samples a continuous integer within [min, max] inclusive.
 */
export function sampleInt(min, max, rng = Math.random) {
  return Math.floor(rng() * (max - min + 1)) + min;
}
