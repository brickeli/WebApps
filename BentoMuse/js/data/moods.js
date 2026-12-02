export const MOOD_MAP = {
  melancholic: {
    label: 'Melancholic',
    accent: '71, 105, 148',
    visual: ['fog', 'rain', 'minimal', 'solitude', 'blue hour', 'overcast', 'empty street', 'twilight', 'reflections', 'muted tones'],
    textual: ['solitude', 'loneliness', 'rain', 'melancholy', 'quiet', 'sorrow', 'longing', 'stillness', 'farewell', 'shadows']
  },
  electric: {
    label: 'Electric',
    accent: '14, 165, 233',
    visual: ['neon', 'kinetic', 'contrast', 'storm', 'vibrant', 'lightning', 'motion blur', 'prism', 'high saturation', 'glow'],
    textual: ['energy', 'spark', 'momentum', 'voltage', 'intensity', 'pulse', 'catalyst', 'charge', 'velocity', 'fire']
  },
  grounded: {
    label: 'Grounded',
    accent: '77, 124, 85',
    visual: ['earth', 'texture', 'moss', 'analog', 'warmth', 'stone', 'woodgrain', 'clay', 'natural light', 'terracotta'],
    textual: ['craft', 'earth', 'presence', 'stillness', 'foundations', 'roots', 'patience', 'simplicity', 'substance', 'honesty']
  },
  ethereal: {
    label: 'Ethereal',
    accent: '139, 124, 214',
    visual: ['mist', 'light beams', 'pastel', 'haze', 'celestial', 'iridescent', 'soft focus', 'aurora', 'translucent', 'daybreak'],
    textual: ['wonder', 'dream', 'light', 'transcendence', 'reverie', 'grace', 'infinity', 'illusion', 'silence', 'horizon']
  },
  nostalgic: {
    label: 'Nostalgic',
    accent: '180, 118, 72',
    visual: ['vintage film', 'golden hour', 'grain', 'sepia', 'retro', 'super 8', 'faded print', 'polaroid', 'amber light', 'archive'],
    textual: ['memory', 'past', 'time', 'remembrance', 'heritage', 'childhood', 'echo', 'nostalgia', 'history', 'keepsake']
  },
  serene: {
    label: 'Serene',
    accent: '56, 148, 158',
    visual: ['calm water', 'zen', 'soft light', 'horizon', 'clouds', 'ripples', 'minimalism', '晨雾', 'clear sky', 'botanical'],
    textual: ['peace', 'calm', 'harmony', 'balance', 'tranquility', 'breath', 'clarity', 'serenity', 'meditation', 'rest']
  },
  mysterious: {
    label: 'Mysterious',
    accent: '94, 72, 148',
    visual: ['chiaroscuro', 'silhouette', 'deep shadow', 'nocturne', 'smoke', 'labyrinth', 'eclipse', 'monolith', 'foggy forest', 'candlelight'],
    textual: ['enigma', 'secret', 'unknown', 'shadow', 'riddle', 'labyrinth', 'hidden', 'myth', 'oracle', 'depth']
  },
  euphoric: {
    label: 'Euphoric',
    accent: '217, 119, 6',
    visual: ['sunburst', 'confetti', 'bloom', 'radiant', 'lens flare', 'kaleidoscope', 'gold leaf', 'festival', 'vivid color', 'soaring'],
    textual: ['joy', 'bliss', 'triumph', 'ecstasy', 'wonder', 'celebration', 'rapture', 'radiance', 'freedom', 'abundance']
  },
  chaotic: {
    label: 'Chaotic',
    accent: '214, 64, 98',
    visual: ['glitch', 'collage', 'fractured', 'crowd', 'splatter', 'double exposure', 'brutalist', 'static', 'tangle', 'distorted'],
    textual: ['chaos', 'disorder', 'rebellion', 'friction', 'entropy', 'noise', 'anarchy', 'turbulence', 'rupture', 'wild']
  },
  cozy: {
    label: 'Cozy',
    accent: '168, 92, 62',
    visual: ['hearth', 'knit texture', 'warm lamp', 'autumn leaves', 'ceramic mug', 'rainy window', 'bookshelf', 'amber glow', 'cabin', 'linen'],
    textual: ['comfort', 'shelter', 'warmth', 'home', 'sanctuary', 'gentleness', 'hearth', 'haven', 'kindness', 'solace']
  }
};

export const SAMPLE_TOPICS = [
  'Brutalist Architecture',
  'Bioluminescent Fungi',
  'Analog Synthesizers',
  'Botanical Illustration',
  'Deep Sea Exploration',
  'Retro Futurism',
  'Kinetic Sculpture',
  'Nocturnal Street Photography',
  'Japanese Joinery',
  'Celestial Cartography',
  'Desert Modernism',
  'Mycelial Networks',
  'Stained Glass',
  'Vintage Typography',
  'Solarpunk Cities'
];

export function getRandomSeed() {
  const moodKeys = Object.keys(MOOD_MAP);
  const topic = SAMPLE_TOPICS[Math.floor(Math.random() * SAMPLE_TOPICS.length)];
  const feeling = moodKeys[Math.floor(Math.random() * moodKeys.length)];
  return { topic, feeling };
}

function pickModifier(list, fallback) {
  if (!Array.isArray(list) || list.length === 0) return fallback;
  return list[Math.floor(Math.random() * list.length)];
}

export function buildQueries(topic, feelingKey) {
  const cleanTopic = topic.trim();
  const mood = MOOD_MAP[feelingKey] || MOOD_MAP.grounded;

  const visualMod = pickModifier(mood.visual, 'minimal');
  const textualMod = pickModifier(mood.textual, 'craft');

  return {
    visualQuery: `${cleanTopic} ${visualMod}`.trim(),
    textualQuery: `${cleanTopic} ${textualMod}`.trim(),
    visualMod,
    textualMod
  };
}
