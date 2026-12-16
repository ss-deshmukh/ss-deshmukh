// Pala Labs page: its own scene table on the shared story runtime.

import { start } from './story.js';
import { ORBIT } from './scenes.js';

import { jamGlobe } from './shapes/globe.js';
import { polkadot } from './shapes/polkadot.js';
import { assembly } from './shapes/assembly.js';
import { vault } from './shapes/vault.js';
import { digest } from './shapes/digest.js';

const SHAPES = { polkadot, jamGlobe, assembly, vault, digest };

const SCENES = [
  { ...ORBIT, id: 'intro',       shape: 'polkadot',   side: 'left',   yaw: 0.0,   pitch: 0.05, box: [2.3, 2.3], size: 0.012, aperture: 0.07, aura: [0.16, 0.15, 0.30] },
  { ...ORBIT, id: 'jam',         shape: 'jamGlobe',   side: 'right',  yaw: 0.0,   pitch: 0.35, box: [2.3, 2.3], size: 0.012, aperture: 0.07, aura: [0.22, 0.08, 0.30] },
  { ...ORBIT, id: 'openshore',   shape: 'assembly',   side: 'left',   yaw: -0.25, pitch: 0.45, box: [2.8, 2.0], size: 0.013, aperture: 0.08, aura: [0.06, 0.16, 0.30] },
  { ...ORBIT, id: 'team-wallet', shape: 'vault',      side: 'right',  yaw: -0.35, pitch: 0.05, box: [2.2, 2.2], size: 0.013, aperture: 0.08, aura: [0.26, 0.18, 0.06] },
  { ...ORBIT, id: 'digest',      shape: 'digest',     side: 'left',   yaw: 0.15,  pitch: 0.05, box: [4.1, 1.7], size: 0.013, aperture: 0.06, aura: [0.08, 0.20, 0.22] },
  { ...ORBIT, id: 'back',        shape: 'polkadot',   side: 'center', yaw: 0.0,   pitch: 0.05, box: [3.2, 3.2], size: 0.012, aperture: 0.07, aura: [0.16, 0.15, 0.30] },
];

start({ scenes: SCENES, shapes: SHAPES });
