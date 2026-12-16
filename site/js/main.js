// Home page: the scene table (which shape each chapter shows and how the camera frames it).

import { start } from './story.js';
import { ORBIT, ROAD } from './scenes.js';

import { face } from './shapes/face.js';
import { quadruped } from './shapes/quadruped.js';
import { pipeline } from './shapes/pipeline.js';
import { merkle } from './shapes/merkle.js';
import { chain } from './shapes/chain.js';
import { polkadot } from './shapes/polkadot.js';
import { hobbies } from './shapes/hobbies.js';
import { road } from './shapes/road.js';

const SHAPES = { face, quadruped, pipeline, merkle, chain, polkadot, hobbies, road };

const SCENES = [
  { ...ORBIT, id: 'hello',     shape: 'face',      side: 'left',  yaw: 0.0,   pitch: 0.02, box: [2.5, 2.5], size: 0.012, aperture: 0.06, aura: [0.16, 0.14, 0.36] },
  { ...ORBIT, id: 'robotics',  shape: 'quadruped', side: 'right', yaw: -0.55, pitch: 0.18, box: [2.4, 1.5], size: 0.013, aperture: 0.08, aura: [0.10, 0.18, 0.32] },
  { ...ORBIT, id: 'data',      shape: 'pipeline',  side: 'left',  yaw: 0.12,  pitch: 0.10, box: [4.0, 1.8], size: 0.013, aperture: 0.06, aura: [0.06, 0.22, 0.24] },
  { ...ORBIT, id: 'barcelona', shape: 'merkle',    side: 'right', yaw: -0.25, pitch: 0.10, box: [2.5, 2.1], size: 0.013, aperture: 0.08, aura: [0.28, 0.10, 0.12] },
  { ...ORBIT, id: 'biochain',  shape: 'chain',     side: 'left',  yaw: 0.48,  pitch: 0.20, box: [3.9, 1.7], size: 0.013, aperture: 0.08, aura: [0.30, 0.20, 0.06] },
  { ...ORBIT, id: 'pala',      shape: 'polkadot',  side: 'right', yaw: 0.0,   pitch: 0.05, box: [2.3, 2.3], size: 0.012, aperture: 0.07, aura: [0.16, 0.15, 0.30] },
  { ...ORBIT, id: 'life',      shape: 'hobbies',   side: 'left',  yaw: -0.15, pitch: 0.42, box: [3.6, 1.8], size: 0.013, aperture: 0.08, aura: [0.30, 0.12, 0.16] },
  { ...ROAD, id: 'reveal',  side: 'left',   eye: [0, 7, 12],      target: [0, 0, -22],   shift: [[0.22, 0], [0, 0.25]],  size: 0.035, person: 0, fog: 0.018, dawn: 0.30 },
  { ...ROAD, id: 'road',    side: 'right',  eye: [2.2, 1.5, 5.0], target: [1.0, 0.4, -6], shift: [[-0.40, 0.04], [0, 0.45]], size: 0.035, person: 1, fog: 0.030, dawn: 0.60 },
  { ...ROAD, id: 'contact', side: 'center', eye: [0.3, 1.0, 6.0], target: [0, 3.3, -10],  shift: [[0, 0], [0, 0.10]],     size: 0.035, person: 1, fog: 0.030, dawn: 1.00 },
];

start({ scenes: SCENES, shapes: SHAPES });
