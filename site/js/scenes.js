// Cameras shared by every page: scene presets and how a scene's camera is framed.
// Each page's entry script (main.js, pala.js) holds its own scene table.

export const ORBIT = { fov: 30, turb: 1, fog: 0, dawn: 0, person: 0, sway: 0.1 };
export const ROAD = { shape: 'road', fov: 40, aperture: 0, sway: 0.02, aura: [0, 0, 0], turb: 1 };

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
