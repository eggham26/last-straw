// The nine worlds. Plain data: bridge.js knows how to draw each kind of shape.
// To add more, add them in threes, so every day still gets three different ones.
//
// sky: top to horizon.  far / near: [shape, body, top edge, shading].
// ground: surface, then two speckles.  rock: three layers.  liquid: deep, body, foam.
// outline: a lighter edge for objects, so they show up against a dark sky.
// wood: post, shade, bands, cable, two plank colours.

export const THEMES = [
  {
    id: 'canyon', name: 'Dusty Canyon', puller: '🐫', weather: null,
    sky: ['#16213e', '#1d3557', '#2f5d7c', '#4f8a94', '#8fb39a', '#e8c98c', '#f4a65e'], stars: '#fff6e0',
    orb: { r: 11, up: 21, colour: '#fff6e0', shade: '#ffc83d', glow: '#ffc83d' }, cloud: ['#fff6e0', '#c9d8d0'],
    far: ['mesa', '#5d8a8c', '#a9bf9c', '#4f7a80'], near: ['mesaLow', '#8a4a44', '#e08a5c', '#6c3a40'], base: '#4a2230',
    ground: ['#e8c98c', '#f4a65e', '#e08a2c'], rock: ['#a63f34', '#7a2f33', '#4a2230'], rim: '#e08a2c',
    liquid: ['#143f6b', '#1f5f8f', '#8fd3e0'], wood: ['#b06a35', '#6f3f28', '#e8c98c', '#6f3f28', '#b06a35', '#e08a2c'],
    prop: 'cactus',
  },
  {
    id: 'frozen', name: 'Frozen Pass', puller: '🐻‍❄️', weather: 'snow',
    sky: ['#1b2a55', '#294580', '#3f6aa8', '#6896c8', '#98bfe0', '#c6def0', '#e8f2fa'], stars: null,
    orb: { r: 8, up: 40, colour: '#ffffff', shade: '#f4f0d8', glow: '#ffffff' }, cloud: ['#ffffff', '#bcd2e8'],
    far: ['peaks', '#7e9cc4', '#ffffff', '#6a88b4'], near: ['pines', '#2c5566', '#e8f2fa', '#1f4152'], base: '#24405e',
    ground: ['#ffffff', '#e8f2fa', '#bcd2e8'], rock: ['#6f8fb8', '#4c6a98', '#2e4570'], rim: '#c6def0',
    liquid: ['#1f4a78', '#3a7cae', '#e8f8ff'], wood: ['#8a5a3c', '#54362a', '#ffffff', '#54362a', '#8a5a3c', '#a8744a'],
    prop: 'pine',
  },
  {
    id: 'jungle', name: 'Lost Jungle', puller: '🐘', weather: 'fireflies',
    sky: ['#0e3b3a', '#14544a', '#1f7058', '#3a8f62', '#6cb06c', '#a8d080', '#e0eca0'], stars: null,
    orb: { r: 10, up: 34, colour: '#fbf8c8', shade: '#f0e07a', glow: '#e0eca0' }, cloud: null,
    far: ['canopy', '#3f8a5c', '#7cc070', '#34764f'], near: ['canopyLow', '#1f5a3e', '#4a9a4e', '#164631'], base: '#123626',
    ground: ['#8ad04e', '#5aa83e', '#3a8034'], rock: ['#7a5a34', '#5a4028', '#36281e'], rim: '#4a9a4e',
    liquid: ['#0f5a5a', '#1f8a80', '#a8f0d0'], wood: ['#8a6a3a', '#54401f', '#6cb04a', '#3a7a34', '#8a6a3a', '#a88448'],
    prop: 'fern',
  },
  {
    id: 'lava', outline: '#c08a78', name: 'Dragon Forge', puller: '🐉', weather: 'embers',
    sky: ['#120a14', '#241018', '#40141c', '#661c1e', '#96301e', '#cc5520', '#f08c2c'], stars: null,
    orb: null, cloud: ['#4a2830', '#341c26'],
    far: ['volcano', '#4a1c24', '#ff9a2c', '#3a1620'], near: ['spikes', '#2a1420', '#7a2a24', '#1e0e18'], base: '#1a0c14',
    ground: ['#6a5058', '#4a3840', '#8a3020'], rock: ['#40303a', '#2e222c', '#1c141e'], rim: '#e0521e',
    liquid: ['#b8300e', '#f0641a', '#ffe060'], wood: ['#5a5a68', '#34343f', '#e0521e', '#44444f', '#5a5a68', '#74747f'],
    prop: 'crystal',
  },
  {
    id: 'city', outline: '#8a9ad0', name: 'Neon City', puller: '🐎', weather: 'rain',
    sky: ['#070a1c', '#0c1230', '#131c46', '#1c2a60', '#2a3f7c', '#3a5a94', '#4f7cac'], stars: '#8fb8d8',
    orb: { r: 9, up: 62, colour: '#f0f4e0', shade: '#c8d0c0', glow: '#4f7cac' }, cloud: null,
    far: ['towers', '#1f3060', '#2f4880', '#ffd860'], near: ['towersLow', '#101a3a', '#28e0d0', '#ff5a8a'], base: '#0a1128',
    ground: ['#a0a8b8', '#6a7284', '#525a6c'], rock: ['#4a5266', '#363e52', '#222838'], rim: '#28e0d0',
    liquid: ['#0c1c44', '#16347a', '#28e0d0'], wood: ['#d8dce8', '#7a8298', '#ff5a8a', '#28e0d0', '#6a7284', '#8a92a4'],
    prop: 'lamp',
  },
  {
    id: 'moon', outline: '#a0a6bc', name: 'Moon Base', puller: '👾', weather: null,
    sky: ['#04050c', '#05070f', '#070a16', '#0a0e1e', '#0e1428', '#141b34', '#1c2542'], stars: '#ffffff',
    orb: { r: 14, up: 52, colour: '#4a9ad8', shade: '#5aa84a', glow: '#1f4a80' }, cloud: null,
    far: ['craters', '#5a5e70', '#9a9eac', '#4a4e60'], near: ['cratersLow', '#3e4254', '#74788a', '#323648'], base: '#262a3a',
    ground: ['#e4e6ea', '#b8bcc8', '#8a8e9c'], rock: ['#7c8090', '#5c6072', '#3c4052'], rim: '#b8bcc8',
    liquid: ['#1a5a2a', '#3ac04a', '#d0ffa0'], wood: ['#e4e6ea', '#8a8e9c', '#e8742c', '#b8bcc8', '#8a8e9c', '#b8bcc8'],
    prop: 'flag',
  },
  {
    id: 'haunted', outline: '#8aa08a', name: 'Haunted Bog', puller: '👻', weather: 'mist',
    sky: ['#0c1418', '#142228', '#1e3438', '#2c4a48', '#40645a', '#5e8068', '#869c74'], stars: '#c8d8b0',
    orb: { r: 13, up: 40, colour: '#f4f0c0', shade: '#d8d090', glow: '#869c74' }, cloud: ['#3a5450', '#2a403e'],
    far: ['deadwood', '#34504c', '#4a6a5e', '#2a4240'], near: ['deadwoodLow', '#182826', '#2c4540', '#101c1c'], base: '#101a1a',
    ground: ['#7a8a50', '#56683e', '#3e5034'], rock: ['#4a4438', '#36322c', '#221f1f'], rim: '#6a7a48',
    liquid: ['#2a4a1c', '#4f7a28', '#c0e060'], wood: ['#6a5a50', '#3a302e', '#8a9a60', '#3a302e', '#6a5a50', '#80705f'],
    prop: 'grave',
  },
  {
    id: 'beach', name: 'Crab Island', puller: '🦀', weather: null,
    sky: ['#1a78c8', '#2c90d8', '#46a8e4', '#6cc0ec', '#98d6f0', '#c4eaf4', '#f0f8e8'], stars: null,
    orb: { r: 10, up: 66, colour: '#fffbe0', shade: '#ffe25a', glow: '#ffe25a' }, cloud: ['#ffffff', '#c4e4f0'],
    far: ['islands', '#4aa88a', '#a0dc90', '#3a9078'], near: ['sea', '#1f8ab8', '#d8f8f8', '#3aa8cc'], base: '#1a78a8',
    ground: ['#fff0b8', '#f6dc90', '#e0b860'], rock: ['#e0b060', '#c48c48', '#946438'], rim: '#f6dc90',
    liquid: ['#0f7ea8', '#1fb0c8', '#f0ffff'], wood: ['#c8935a', '#84562f', '#ff6a5a', '#84562f', '#c8935a', '#e0b070'],
    prop: 'palm',
  },
  {
    id: 'farm', name: 'Harvest Hills', puller: '🚜', weather: 'leaves',
    sky: ['#3a5a9a', '#5a7cb4', '#86a0c4', '#b4bcc4', '#dcd0b0', '#f4d890', '#fcc860'], stars: null,
    orb: { r: 12, up: 26, colour: '#fff4c0', shade: '#ffb43a', glow: '#ffd870' }, cloud: ['#fff4e0', '#e0c8a8'],
    far: ['hills', '#b0924a', '#e4c464', '#9a7c40'], near: ['fields', '#8a5a2c', '#d89038', '#74481f'], base: '#4e341e',
    ground: ['#b4c04a', '#8a9c38', '#d89038'], rock: ['#8a5630', '#684024', '#44291a'], rim: '#a8803c',
    liquid: ['#23567a', '#3a80a0', '#c8ecec'], wood: ['#c44a34', '#7a2a22', '#fff4e0', '#7a4a28', '#b07840', '#cc9450'],
    prop: 'hay',
  },
];
