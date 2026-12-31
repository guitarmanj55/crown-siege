// How each region looks, as data. A battle takes the look of its warband's region; without one, the old dusk.
// sky: colour stops from the top to the horizon. sun: height above the ground and size in world units, x as a share of
// the screen. layers, far to near: f = how much they follow the camera, shape = outline (see scenery.js), deco = what
// stands on them. ground: top, just below, bottom. weather: 'mist' | 'rain' | 'fireflies' | 'snow'.

const DUSK = {
  sky: [[0, '#1c1736'], [0.45, '#5a3463'], [0.78, '#c4626a'], [1, '#f3a65a']],
  sun: { x: 0.66, y: 95, r: 34, core: '#ffd890', glow: '255,190,120' },
  stars: 26,
  layers: [
    { f: 0.1, seed: 1.7, base: 150, amp: 70, color: '#4b3463', shape: 'hills' },
    { f: 0.25, seed: 4.2, base: 95, amp: 50, color: '#36264a', shape: 'hills' },
    { f: 0.5, seed: 8.9, base: 42, amp: 22, color: '#241c30', shape: 'hills', deco: 'pines', size: 14 },
  ],
  ground: ['#3b4527', '#2e3220', '#15130e'], path: 'rgba(160,130,90,0.16)', tuft: '#4c5a30',
};

const WOODS = {
  sky: [[0, '#1f3f52'], [0.5, '#4f8583'], [0.85, '#b5c79a'], [1, '#e6dcae']],
  sun: { x: 0.3, y: 170, r: 26, core: '#fff3c8', glow: '255,240,190' },
  stars: 0,
  layers: [
    { f: 0.08, seed: 2.1, base: 150, amp: 40, color: '#6d9c92', shape: 'hills', deco: 'pines', size: 34 },
    { f: 0.22, seed: 5.6, base: 92, amp: 30, color: '#437469', shape: 'hills', deco: 'pines', size: 52 },
    { f: 0.5, seed: 3.3, base: 30, amp: 14, color: '#264b43', shape: 'hills', deco: 'pines', size: 74 },
  ],
  ground: ['#5c7a38', '#3d5429', '#1a2314'], path: 'rgba(205,180,120,0.22)', tuft: '#7a9a48', weather: 'mist',
};

const IRON = {
  sky: [[0, '#23242f'], [0.45, '#474353'], [0.8, '#86645f'], [1, '#c98a5c']],
  clouds: '#2f2f3b',
  stars: 0,
  layers: [
    { f: 0.08, seed: 6.4, base: 165, amp: 60, color: '#6a5359', shape: 'mesas' },
    { f: 0.24, seed: 1.2, base: 90, amp: 46, color: '#4c3b42', shape: 'mesas' },
    { f: 0.5, seed: 7.7, base: 30, amp: 16, color: '#30262b', shape: 'hills', deco: 'rocks', size: 16 },
  ],
  ground: ['#7a5a42', '#553e30', '#231a16'], path: 'rgba(230,180,130,0.16)', tuft: '#8f6d50', weather: 'rain',
};

const FENS = {
  sky: [[0, '#0f2430'], [0.5, '#1d4a4b'], [0.85, '#4a8a63'], [1, '#93b866']],
  sun: { x: 0.72, y: 215, r: 24, core: '#eaf6d8', glow: '200,255,190' },
  stars: 18,
  layers: [
    { f: 0.08, seed: 3.9, base: 110, amp: 34, color: '#2c6560', shape: 'hills' },
    { f: 0.24, seed: 8.1, base: 58, amp: 20, color: '#1f4a4a', shape: 'hills', deco: 'dead', size: 60 },
    { f: 0.5, seed: 2.8, base: 20, amp: 9, color: '#153435', shape: 'hills', deco: 'dead', size: 84 },
  ],
  ground: ['#4a6b46', '#304c3a', '#12211c'], path: 'rgba(170,200,130,0.16)', tuft: '#6b9455', pools: '#5fae8b', weather: 'fireflies',
};

const PEAKS = {
  sky: [[0, '#2c3a70'], [0.45, '#7d78b4'], [0.8, '#e0a3b4'], [1, '#ffdcb4']],
  sun: { x: 0.6, y: 120, r: 30, core: '#fff2d2', glow: '255,220,180' },
  stars: 8,
  layers: [
    { f: 0.07, seed: 5.1, base: 170, amp: 90, color: '#8c8fc0', shape: 'peaks', snow: '#eef0ff' },
    { f: 0.2, seed: 9.4, base: 95, amp: 62, color: '#646aa2', shape: 'peaks', snow: '#d5daf4' },
    { f: 0.5, seed: 1.9, base: 34, amp: 16, color: '#454b7c', shape: 'hills', deco: 'pines', size: 34 },
  ],
  ground: ['#dfe6f5', '#9fabcb', '#454d70'], path: 'rgba(90,100,140,0.2)', tuft: '#f4f7ff', weather: 'snow',
};

const BY_WARBAND = { swarm: WOODS, brutes: IRON, shamans: FENS, trolls: PEAKS };
export const themeFor = (world) => BY_WARBAND[world.warband] || DUSK;
