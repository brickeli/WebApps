// js/data/scenarios.js
export const SCENARIO_PRESETS = {
  mobileCheckout: {
    id: 'mobileCheckout',
    name: 'Mobile Checkout Flow',
    category: 'E-Commerce & Payments',
    summary: 'Cart review, address entry, and payment commitment under realistic mobile conditions.',
    requiresStableConnection: true,
    steps: [
      {
        id: 'cart-review',
        label: '1. Cart & Promo Code Review',
        minContrastRatio: 4.5,
        minTapTargetPx: 44,
        estimatedSeconds: 35,
        complexityScore: 2,
        requiresMemoryRecall: false,
        penalizesInterruptions: false,
        isHighStakes: false,
        hasHardTimeout: false,
        inputModality: 'standard'
      },
      {
        id: 'shipping-form',
        label: '2. Address & Autofill Entry',
        minContrastRatio: 4.0,
        minTapTargetPx: 38,
        estimatedSeconds: 60,
        complexityScore: 3,
        requiresMemoryRecall: false,
        penalizesInterruptions: true,
        isHighStakes: false,
        hasHardTimeout: false,
        inputModality: 'text-entry'
      },
      {
        id: 'payment-confirm',
        label: '3. Payment & Final Order Commit',
        minContrastRatio: 4.5,
        minTapTargetPx: 44,
        estimatedSeconds: 45,
        complexityScore: 3,
        requiresMemoryRecall: true,
        penalizesInterruptions: true,
        isHighStakes: true,
        hasHardTimeout: false,
        inputModality: 'text-entry'
      }
    ]
  },

  twoFactorLogin: {
    id: 'twoFactorLogin',
    name: '2FA & Account Verification',
    category: 'Authentication & Security',
    summary: 'Credential sign-in followed by switching to an authenticator or SMS code before a short timer.',
    requiresStableConnection: true,
    steps: [
      {
        id: 'credentials',
        label: '1. Email & Password Entry',
        minContrastRatio: 4.5,
        minTapTargetPx: 44,
        estimatedSeconds: 25,
        complexityScore: 2,
        requiresMemoryRecall: true,
        penalizesInterruptions: false,
        isHighStakes: false,
        hasHardTimeout: false,
        inputModality: 'text-entry'
      },
      {
        id: 'otp-verify',
        label: '2. Code Retrieval & Verification',
        minContrastRatio: 4.0,
        minTapTargetPx: 38,
        estimatedSeconds: 45,
        complexityScore: 4,
        requiresMemoryRecall: true,
        penalizesInterruptions: true,
        isHighStakes: false,
        hasHardTimeout: true,
        inputModality: 'text-entry'
      }
    ]
  },

  denseDataFilters: {
    id: 'denseDataFilters',
    name: 'Dense Data Table & Filters',
    category: 'Productivity & Analytics',
    summary: 'Filtering, sorting, and exporting records from a multi-column table.',
    requiresStableConnection: false,
    steps: [
      {
        id: 'filter-setup',
        label: '1. Multi-Facet Filter Configuration',
        minContrastRatio: 4.5,
        minTapTargetPx: 36,
        estimatedSeconds: 50,
        complexityScore: 4,
        requiresMemoryRecall: true,
        penalizesInterruptions: true,
        isHighStakes: false,
        hasHardTimeout: false,
        inputModality: 'precision-pointer'
      },
      {
        id: 'row-inspect',
        label: '2. Row Selection & Bulk Action',
        minContrastRatio: 3.5,
        minTapTargetPx: 36,
        estimatedSeconds: 40,
        complexityScore: 3,
        requiresMemoryRecall: false,
        penalizesInterruptions: false,
        isHighStakes: true,
        hasHardTimeout: false,
        inputModality: 'precision-pointer'
      }
    ]
  },

  accountOnboarding: {
    id: 'accountOnboarding',
    name: 'Multi-Step Account Onboarding',
    category: 'Activation & Setup',
    summary: 'Profile setup, preference choices, and initial workspace configuration.',
    requiresStableConnection: false,
    steps: [
      {
        id: 'profile-basics',
        label: '1. Profile & Role Details',
        minContrastRatio: 4.5,
        minTapTargetPx: 44,
        estimatedSeconds: 45,
        complexityScore: 2,
        requiresMemoryRecall: false,
        penalizesInterruptions: false,
        isHighStakes: false,
        hasHardTimeout: false,
        inputModality: 'text-entry'
      },
      {
        id: 'preferences-setup',
        label: '2. Preferences & Permissions',
        minContrastRatio: 4.5,
        minTapTargetPx: 40,
        estimatedSeconds: 75,
        complexityScore: 3,
        requiresMemoryRecall: false,
        penalizesInterruptions: true,
        isHighStakes: false,
        hasHardTimeout: false,
        inputModality: 'standard'
      },
      {
        id: 'first-action',
        label: '3. First Guided Action',
        minContrastRatio: 4.5,
        minTapTargetPx: 44,
        estimatedSeconds: 60,
        complexityScore: 3,
        requiresMemoryRecall: false,
        penalizesInterruptions: true,
        isHighStakes: false,
        hasHardTimeout: false,
        inputModality: 'standard'
      }
    ]
  }
};

export function applyScenarioOverrides(scenario, overrides = {}) {
  const minContrastOverride =
    overrides.minContrastRatio != null ? Number(overrides.minContrastRatio) : null;
  const minTapTargetOverride =
    overrides.minTapTargetPx != null ? Number(overrides.minTapTargetPx) : null;
  const offlineResilience = Boolean(overrides.offlineResilience);

  return {
    ...scenario,
    requiresStableConnection: offlineResilience ? false : Boolean(scenario.requiresStableConnection),
    offlineResilience,
    steps: (scenario.steps || []).map((step) => ({
      ...step,
      minContrastRatio: minContrastOverride ?? step.minContrastRatio,
      minTapTargetPx: minTapTargetOverride ?? step.minTapTargetPx
    }))
  };
}
