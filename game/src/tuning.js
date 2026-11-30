// Emberfall — Survive the Ashen Vale. All tuning numbers in one place.
// Single purpose: the one source of truth for balance, palette and screens,
// so the rest of the game never hard-codes a number of its own.
// The playfield is a fixed 1280x720 logical area; the camera scrolls a
// 3200-wide valley, so no rule below depends on the screen size.

export const TUNE = Object.freeze({
  view: Object.freeze({ width: 1280, height: 720 }),
  world: Object.freeze({ width: 3200, ground: 600 }),
  /** The simulation's fixed step, in seconds: 60 updates a second. */
  step: 1 / 60,
  /** One full day (daylight plus night) measured in real seconds. */
  daySeconds: 120,
  /** Share of the day that is daylight; the remainder is night. */
  daylight: 0.58,
  /** Nights to endure; dawn of the following day brings the rescue. */
  nightsToWin: 5,
  hero: Object.freeze({
    width: 34,
    height: 64,
    walk: 235,
    sprint: 335,
    /** Seconds of holding E to pull one yield from a node. */
    channelSeconds: 0.7,
    /** Seconds a hatchet swing stays out. */
    swingSeconds: 0.38,
    swingReach: 74,
    maxHealth: 100,
    maxHunger: 100,
    /** Hunger lost each second; sprinting adds extra on top. */
    hungerDrain: 0.55,
    sprintDrain: 0.9,
    /** Health lost each second while starving (hunger at 0). */
    starveHurt: 2.2,
    /** Health regained each second while warm beside a lit campfire. */
    firesideHeal: 1.6,
    /** Short invulnerability after a hit, so one bite is one bite. */
    hurtGrace: 0.9,
  }),
  wolf: Object.freeze({
    width: 64,
    height: 40,
    health: 3,
    speed: 205,
    /** From night 3 the pack is starving: quicker, and it will brave firelight. */
    starvingSpeed: 245,
    damage: 9,
    attackWait: 1.1,
    /** Wolves will not step inside a lit campfire's glow unless starving. */
    fireFear: 250,
    /** A torch in hand keeps a wolf this far off. */
    torchScare: 130,
    meat: 1,
    score: 25,
  }),
  boar: Object.freeze({
    width: 58,
    height: 40,
    health: 4,
    grazeSpeed: 55,
    chargeSpeed: 300,
    damage: 7,
    attackWait: 1.4,
    /** How near the hero must come before a boar charges. */
    chargeTrigger: 150,
    meat: 2,
    score: 20,
  }),
  harvest: Object.freeze({
    pineWood: 3,
    stoneRock: 3,
    berryBush: 3,
    capPatch: 2,
    /** A stripped node sprouts again elsewhere after this many seconds. */
    regrowSeconds: 45,
  }),
  food: Object.freeze({
    berryHunger: 16,
    capHunger: 12,
    /** A wild pale cap has this chance to be bitter and sting instead. */
    capBitterChance: 0.3,
    capBitterHurt: 12,
    meatHunger: 30,
    meatHeal: 6,
  }),
  /** A lit campfire burns this much fuel a second; feeding it costs wood. */
  fire: Object.freeze({
    burnPerSecond: 0.004,
    /** Fuel restored by one log fed to the fire. */
    stokeFuel: 0.25,
    /** Seconds of holding E to feed one log. */
    stokeSeconds: 0.6,
    /** A fire still warms and heals this far away. */
    warmRadius: 240,
  }),
  weather: Object.freeze({
    /** Chance a new stretch of clear sky opens with rain. */
    rainChance: 0.35,
    rainShort: 22,
    rainLong: 40,
  }),
  score: Object.freeze({
    dawn: 100,
    nightSurvived: 60,
    gather: 2,
    build: 15,
    wolf: 25,
    boar: 20,
    /** Bonus for living to see the rescue dawn of day 6. */
    rescue: 200,
  }),
  /** Where the best score is kept between visits (this browser only). */
  bestKey: 'emberfall.best',
});

/** The four things the hero can build, in the order keys 1-4 build them. */
export const RECIPES = Object.freeze([
  Object.freeze({
    key: 'torch', name: 'Torch', cost: Object.freeze({ wood: 1, cap: 1 }),
    blurb: 'Light in hand — wolves keep their distance',
  }),
  Object.freeze({
    key: 'fire', name: 'Campfire', cost: Object.freeze({ wood: 3, stone: 2 }),
    blurb: 'Warm glow — heals you, wolves fear it',
  }),
  Object.freeze({
    key: 'wall', name: 'Stake wall', cost: Object.freeze({ wood: 4 }),
    blurb: 'Stakes that stop a charging boar',
  }),
  Object.freeze({
    key: 'lean', name: 'Lean-to', cost: Object.freeze({ wood: 6, stone: 4 }),
    blurb: 'Sleep here to skip the night — costs hunger',
  }),
]);

export const COLORS = Object.freeze({
  ink: '#1d1a16',
  parchment: '#f3e6c8',
  parchmentDim: '#cbb98f',
  panel: 'rgba(24, 20, 14, 0.86)',
  panelEdge: '#6b5636',
  health: '#d84a3a',
  healthBack: '#3a1f1a',
  hunger: '#e8a33d',
  hungerBack: '#3a2c17',
  gold: '#ffd23d',
  daySky: '#ffe9a8',
  nightSky: '#0d1526',
});

export const FONTS = Object.freeze({
  serif: 'Georgia, "Times New Roman", serif',
  ui: 'system-ui, -apple-system, "Segoe UI", sans-serif',
});

/** Screen names, kept here so the renderer and the overlay never import each other. */
export const SCREEN = Object.freeze({
  title: 'title',
  play: 'play',
  paused: 'paused',
  over: 'over',
  won: 'won',
});
