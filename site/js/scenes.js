// The scene table: which shape each chapter shows and how the camera frames it.

import { sphere } from './shapes/sphere.js';
import { gears } from './shapes/gears.js';
import { bicycle } from './shapes/bicycle.js';
import { pipeline } from './shapes/pipeline.js';
import { chain } from './shapes/chain.js';
import { orrery } from './shapes/orrery.js';
import { book } from './shapes/book.js';
import { road } from './shapes/road.js';

export const SHAPES = { sphere, gears, bicycle, pipeline, chain, orrery, book, road };

const ORBIT = { fov: 30, turb: 1, fog: 0, dawn: 0, person: 0, sway: 0.1 };
const ROAD = { shape: 'road', fov: 40, aperture: 0, sway: 0.02, aura: [0, 0, 0], turb: 1 };

export const SCENES = [
  { ...ORBIT, id: 'hello',     shape: 'sphere',   side: 'left',  yaw: 0.0,   pitch: 0.10, box: [2.3, 2.3], size: 0.014, aperture: 0.10, aura: [0.16, 0.14, 0.36] },
  { ...ORBIT, id: 'machines',  shape: 'gears',    side: 'right', yaw: -0.35, pitch: 0.08, box: [3.1, 1.8], size: 0.013, aperture: 0.08, aura: [0.10, 0.18, 0.32] },
  { ...ORBIT, id: 'paperwala', shape: 'bicycle',  side: 'left',  yaw: 0.32,  pitch: 0.07, box: [3.0, 1.7], size: 0.013, aperture: 0.08, aura: [0.30, 0.18, 0.08] },
  { ...ORBIT, id: 'data',      shape: 'pipeline', side: 'right', yaw: -0.20, pitch: 0.14, box: [3.4, 1.7], size: 0.013, aperture: 0.08, aura: [0.06, 0.22, 0.24] },
  { ...ORBIT, id: 'biochain',  shape: 'chain',    side: 'left',  yaw: 0.48,  pitch: 0.20, box: [3.9, 1.7], size: 0.013, aperture: 0.08, aura: [0.30, 0.20, 0.06] },
  { ...ORBIT, id: 'opengov',   shape: 'orrery',   side: 'right', yaw: 0.0,   pitch: 0.42, box: [3.3, 1.7], size: 0.012, aperture: 0.07, aura: [0.20, 0.10, 0.34] },
  { ...ORBIT, id: 'novels',    shape: 'book',     side: 'left',  yaw: -0.30, pitch: 0.62, box: [2.4, 2.1], size: 0.013, aperture: 0.08, aura: [0.30, 0.12, 0.16] },
  { ...ROAD, id: 'reveal',  side: 'left',   eye: [0, 7, 12],      target: [0, 0, -22],   shift: [[0.22, 0], [0, 0.25]],  size: 0.035, person: 0, fog: 0.018, dawn: 0.30 },
  { ...ROAD, id: 'road',    side: 'right',  eye: [2.2, 1.5, 5.0], target: [1.0, 0.4, -6], shift: [[-0.40, 0.04], [0, 0.45]], size: 0.035, person: 1, fog: 0.030, dawn: 0.60 },
  { ...ROAD, id: 'contact', side: 'center', eye: [0.3, 1.0, 6.0], target: [0, 3.3, -10],  shift: [[0, 0], [0, 0.10]],     size: 0.035, person: 1, fog: 0.030, dawn: 1.00 },
];

export const PERSON_H = 0.085;
export const HORIZON_Z = -70;   // where the road meets the hills

export const isStacked = (w, h) => w < 700 || w <= h;

// A camera as target + yaw, pitch and log distance, so any two can be blended.
export function sceneCamera(s, aspect, stacked) {
  const fov = (s.fov * Math.PI) / 180;
  let target, yaw, pitch, dist, shift;
  if (s.eye) {
    target = s.target;
    const ox = s.eye[0] - target[0], oy = s.eye[1] - target[1], oz = s.eye[2] - target[2];
    dist = Math.hypot(ox, oy, oz);
    yaw = Math.atan2(ox, oz);
    pitch = Math.asin(oy / dist);
    shift = s.shift[stacked ? 1 : 0];
  } else {
    const L = stacked ? { shift: [0, 0.36], aw: 0.88, ah: 0.40 }
      : s.side === 'left' ? { shift: [0.42, 0], aw: 0.46, ah: 0.68 }
      : s.side === 'right' ? { shift: [-0.42, 0], aw: 0.46, ah: 0.68 }
      : { shift: [0, 0], aw: 0.70, ah: 0.60 };
    target = [0, 0, 0];
    yaw = s.yaw; pitch = s.pitch; shift = L.shift;
    dist = Math.max(s.box[1] / L.ah, s.box[0] / (L.aw * aspect)) / (2 * Math.tan(fov / 2));
  }
  return {
    target, yaw, pitch, logDist: Math.log(dist), fov, shift,
    size: s.size, aperture: s.aperture, aura: s.aura, fog: s.fog, dawn: s.dawn, person: s.person, sway: s.sway, turb: s.turb,
  };
}
