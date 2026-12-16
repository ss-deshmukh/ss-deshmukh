// Builds every shape in Node and checks point counts, NaNs and colour buffers.
// Usage: node scripts/check-shapes.mjs
import { readdirSync } from 'node:fs';
import { N, STRUCT } from '../site/js/shapes/kit.js';

const dir = new URL('../site/js/shapes/', import.meta.url);
let bad = 0;
for (const file of readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'kit.js')) {
  const mod = await import(new URL(file, dir));
  for (const [name, make] of Object.entries(mod)) {
    if (typeof make !== 'function' || make.length > 0) continue;
    if (make.load) await make.load();
    const s = make();
    if (!s || !s.data) continue;
    const problems = [];
    if (s.count !== STRUCT && s.count !== N) problems.push(`count ${s.count}`);
    for (const t of [0, 1.7, 9.3]) {
      s.update(t);
      for (let i = 0; i < s.count * 4; i++) if (!Number.isFinite(s.data[i])) { problems.push(`NaN at t=${t} i=${i >> 2}`); break; }
    }
    if (s.colors && s.colors.length !== s.count * 4) problems.push(`colors length ${s.colors.length}`);
    const tinted = s.colors ? s.colors.reduce((a, v, i) => a + (i % 4 === 3 && v ? 1 : 0), 0) : 0;
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${file}:${name} count=${s.count} want=${Math.round(s.want)} coloured=${tinted}${problems.length ? ' ' + problems.join(', ') : ''}`);
    bad += problems.length ? 1 : 0;
  }
}
process.exit(bad ? 1 : 0);
