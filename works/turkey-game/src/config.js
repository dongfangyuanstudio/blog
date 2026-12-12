// Turkey Dash: Thanksgiving Escape — central tuning and palette.
// Every number the rest of the game uses lives here, so a balance pass
// touches one file instead of hunting through the draw code.
export const GAME = {
  title: 'Turkey Dash: Thanksgiving Escape',
  width: 1280,
  height: 720,
  groundY: 600,
  gravity: 2600,
  jumpVelocity: -980,
  slideTime: 0.55,
  baseSpeed: 340,
  maxSpeed: 660,
  speedRamp: 15, // px/s gained per 100 m travelled
  totalDistance: 3000, // metres to freedom
  maxLives: 3,
  cornScore: 10,
  cornStamina: 26, // how far the farmer is pushed back by one corn
  hitStamina: 60, // how far the farmer gains when the turkey is hurt
  stumbleStamina: 38, // farmer gain on fence / haystack stumble
  invulnerableTime: 1.6,
  spawnGapMin: 340,
  spawnGapMax: 620,
};

// Warm autumn farm palette: dusk sky, straw gold, pumpkin orange.
export const PALETTE = {
  skyTop: '#2e1a4d',
  skyMid: '#b8452e',
  skyLow: '#f2a541',
  sun: '#ffd97a',
  hillFar: '#7a4a2b',
  hillNear: '#5d3a22',
  ground: '#c98f4e',
  groundDark: '#a06a33',
  fence: '#8a5a2b',
  straw: '#e8c268',
  pumpkin: '#e8722a',
  leaf: '#d95f2b',
  leafAlt: '#e8a13a',
  bonfire: '#ff9a2e',
  turkeyBody: '#8a5a33',
  turkeyBelly: '#d9a05b',
  turkeyHead: '#c97b4a',
  turkeyWattle: '#d9382b',
  feather: '#6b4423',
  farmerShirt: '#3e6b8e',
  farmerPants: '#4a3220',
  farmerHat: '#e8c268',
  oven: '#4a4a52',
  ovenGlow: '#ff7a1a',
  knife: '#d8dde2',
  knifeHandle: '#5a2e1a',
  corn: '#f2d13d',
  hudPanel: 'rgba(46, 26, 77, 0.72)',
  hudText: '#ffe9b0',
  title: '#ffd97a',
  danger: '#ff4d3d',
};

// Text shown on the three screens. Kept in config so copy edits stay put.
export const COPY = {
  tagline: 'Thanksgiving is coming. Run, turkey, run!',
  startHint: 'Press SPACE or click to start',
  controls: '↑ / W jump    ↓ / S slide    ← → pace    Click = jump',
  caughtTitle: 'CAUGHT!',
  caughtSub: 'The farmer got you... dinner is served.',
  escapedTitle: 'ESCAPED!',
  escapedSub: 'You made it past the farm. Happy Thanksgiving — alive!',
  restartHint: 'Press R or click to run again',
  scoreLabel: 'SCORE',
  distanceLabel: 'DISTANCE',
  livesLabel: 'LIVES',
  chaseLabel: 'FARMER',
};
