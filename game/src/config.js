// Saffron Caravan Kart — catalogue: 4 tracks, 8 racers, 9 items, 3 cups.
// A caravan of spice traders races tea-carts and pomegranate wagons across
// Persia: saffron fields, Caspian citrus groves, windcatcher alleys and the
// vaulted bazaar. Every name, colour and shape here is original.
export const GAME_TITLE = 'SAFFRON CARAVAN KART';
export const GAME_COUNTS = '4 TRACKS · 8 RACERS · 9 ITEMS · 3 CUPS · 3 LAPS';

export const RACERS = [
  { name: 'YOU',     title: 'Caravan Captain', color: '#ffd23f', dark: '#8a5a00', hat: 'turban',  speed: 1.00, accel: 1.00, grip: 1.00 },
  { name: 'ANAR',    title: 'Pomegranate Grower', color: '#e63950', dark: '#7c1226', hat: 'crown', speed: 1.02, accel: 0.94, grip: 0.96 },
  { name: 'CHAI',    title: 'Tea-House Runner', color: '#2ec4b6', dark: '#0d5c54', hat: 'cap',    speed: 0.97, accel: 1.08, grip: 1.02 },
  { name: 'SARA',    title: 'Saffron Picker', color: '#ff8c42', dark: '#8a3d00', hat: 'scarf',  speed: 1.04, accel: 0.92, grip: 0.94 },
  { name: 'PASHA',   title: 'Pistachio Merchant', color: '#7bc950', dark: '#35651c', hat: 'fez', speed: 0.98, accel: 1.00, grip: 1.08 },
  { name: 'ROYA',    title: 'Rosewater Distiller', color: '#f15bb5', dark: '#7d1d58', hat: 'scarf', speed: 1.01, accel: 0.98, grip: 1.00 },
  { name: 'KAVEH',   title: 'Carpet Weaver', color: '#4361ee', dark: '#1b2a6b', hat: 'turban', speed: 0.96, accel: 1.04, grip: 1.10 },
  { name: 'NARENJ',  title: 'Citrus Farmer of Amol', color: '#ff6b35', dark: '#7a2a08', hat: 'cap', speed: 1.03, accel: 0.96, grip: 0.98 },
];

// Each track: control points of a closed spline, a shortcut chord that cuts
// one bend (found by trying), item-box rows, boost pads and a palette.
export const TRACKS = [
  {
    id: 'saffron', name: '1 · SAFFRON FIELDS OF QAEN', laps: 3,
    blurb: 'Purple crocus rows, a dry riverbed shortcut, long drift sweepers.',
    ground: '#5b3a8e', ground2: '#6d47a8', road: '#3d3d4d', edge: '#ffd23f',
    deco: 'crocus', shortcutName: 'DRY RIVERBED',
    points: [[0,-520],[420,-470],[640,-180],[520,140],[700,420],[380,620],[40,520],[-300,660],[-620,430],[-520,60],[-700,-260],[-380,-520]],
    shortcut: [2, 4], boxes: [0.10, 0.38, 0.63, 0.86], pads: [0.24, 0.55, 0.78],
  },
  {
    id: 'citrus', name: '2 · CASPIAN CITRUS GROVES', laps: 3,
    blurb: 'Orange groves near Amol, tight S-bends, an irrigation-channel cut.',
    ground: '#1e6b3a', ground2: '#27854a', road: '#4a4238', edge: '#ffffff',
    deco: 'citrus', shortcutName: 'IRRIGATION CUT',
    points: [[0,-560],[380,-520],[300,-220],[620,-60],[560,300],[220,420],[260,680],[-140,640],[-420,430],[-300,120],[-640,-80],[-480,-420]],
    shortcut: [3, 5], boxes: [0.08, 0.33, 0.58, 0.82], pads: [0.20, 0.47, 0.72, 0.93],
  },
  {
    id: 'yazd', name: '3 · YAZD WIND CATCHER ALLEYS', laps: 3,
    blurb: 'Adobe alleys under the badgirs; the qanat tunnel skips the hairpin.',
    ground: '#c98f4e', ground2: '#dda55e', road: '#6b5138', edge: '#2ec4b6',
    deco: 'adobe', shortcutName: 'QANAT TUNNEL',
    points: [[0,-540],[460,-420],[380,-90],[660,180],[420,470],[80,360],[-60,660],[-460,560],[-620,180],[-360,-40],[-560,-380],[-260,-560]],
    shortcut: [8, 10], boxes: [0.12, 0.40, 0.66, 0.88], pads: [0.27, 0.52, 0.80],
  },
  {
    id: 'bazaar', name: '4 · TABRIZ BAZAAR VAULTS', laps: 3,
    blurb: 'The longest covered bazaar on earth: carpet halls, spice vaults, one rug-ramp leap.',
    ground: '#7a2e35', ground2: '#8f3a42', road: '#33334a', edge: '#ffd23f',
    deco: 'bazaar', shortcutName: 'CARPET HALL CUT',
    points: [[0,-580],[500,-480],[620,-120],[340,80],[640,380],[360,660],[0,500],[-360,680],[-660,380],[-480,40],[-680,-300],[-340,-580]],
    shortcut: [2, 4], boxes: [0.09, 0.35, 0.60, 0.84], pads: [0.22, 0.50, 0.75, 0.95],
  },
];

export const CUPS = [
  { name: 'CROCUS CUP', tracks: [0, 1], note: 'Fields then groves — learn drift and items.' },
  { name: 'CARAVAN CUP', tracks: [1, 2, 3], note: 'Groves, alleys, bazaar — shortcuts decide it.' },
  { name: 'GOLDEN SAMOVAR CUP', tracks: [0, 1, 2, 3], note: 'All four roads. Winner takes the samovar.' },
];

// 9 items. `from`/`to` = best/worst position that can roll it: the tail of
// the field rolls comeback items, the leader rolls defence. That is the
// comeback engine — no race is decided on lap one.
export const ITEMS = [
  { id: 'boost',    name: 'SAFFRON BOOST',    icon: '✦', color: '#ffb703', from: 2, to: 8, blurb: 'Golden burst of speed.' },
  { id: 'bomb',     name: 'POMEGRANATE BOMB', icon: '●', color: '#e63950', from: 3, to: 8, blurb: 'Lobbed ahead; ruby blast spins karts.' },
  { id: 'shield',   name: 'TEA SHIELD',       icon: '◍', color: '#2ec4b6', from: 1, to: 6, blurb: 'A steaming dome that eats one hit.' },
  { id: 'slick',    name: 'ROSEWATER SLICK',  icon: '≈', color: '#f15bb5', from: 1, to: 5, blurb: 'Dropped behind; karts spin on it.' },
  { id: 'shell',    name: 'PISTACHIO SHELL',  icon: '◐', color: '#7bc950', from: 2, to: 7, blurb: 'Fired straight; ricochets off edges.' },
  { id: 'carpet',   name: 'FLYING CARPET',    icon: '▭', color: '#9b5de5', from: 5, to: 8, blurb: 'Glide over rough ground, faster.' },
  { id: 'barrage',  name: 'BARBERRY BARRAGE', icon: '⁂', color: '#ef476f', from: 4, to: 8, blurb: 'Three shells in a fan.' },
  { id: 'samovar',  name: 'GOLDEN SAMOVAR',   icon: '♛', color: '#ffd23f', from: 6, to: 8, blurb: 'Invincible, faster, bumps rivals.' },
  { id: 'magnet',   name: 'DATE MAGNET',      icon: '◎', color: '#ff8c42', from: 4, to: 8, blurb: 'Pulls you toward the kart ahead.' },
];

export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
export const CONTROLS = [
  ['↑ / W', 'accelerate'], ['↓ / S', 'brake · reverse'], ['← → / A D', 'steer'],
  ['SPACE (hold in a turn)', 'drift — release for boost'], ['E / ENTER / click', 'use item'],
  ['R', 'back to track'], ['P', 'pause'], ['M', 'mute'],
];
