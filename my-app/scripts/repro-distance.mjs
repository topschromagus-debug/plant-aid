// Reproduces the "Move farther away" report on synthetic scenes with KNOWN plant size.
//   node scripts/repro-distance.mjs [garden|wall]
import { createFrameAnalyzer } from '../src/scan/frameAnalyzer.js';
import { texturedBg, drawPlant, gardenBg } from '../tests/helpers/synth.js';

const kind = process.argv[2] || 'garden';
const W = 192, H = 256; // portrait analysis frame (real frame 4x)
const profile = process.argv[3] || 'medium';
const plantColor = kind === 'garden-same' ? [50, 130, 45] : [25, 160, 40];
console.log(`scene=${kind} profile=${profile}  (plant height as % of frame height -> what the scanner says)`);
console.log('plant%  bbox(w x h, % of frame)      F     state        message');
for (const frac of [0.85, 0.7, 0.55, 0.4, 0.3, 0.2, 0.12, 0.07, 0.04]) {
  const ry = (H * frac) / 2;
  const rx = ry * 0.75;
  const bg = kind.startsWith('garden') ? gardenBg(W, H, 3) : texturedBg(W, H, [196, 186, 170], 8, 3);
  const img = drawPlant(bg, { cx: W / 2, cy: kind.startsWith('garden') ? H * 0.68 : H / 2, rx, ry, seed: 5, color: plantColor });
  const a = createFrameAnalyzer();
  let out;
  for (let i = 0; i < 10; i++) out = a.analyze({ image: img, frameW: W * 4, frameH: H * 4, profileId: profile, purposeId: 'identify' });
  const b = out.subject.found ? out.subject.bbox : null;
  const bb = b ? `${(b.w * 100).toFixed(0)}x${(b.h * 100).toFixed(0)}` : 'none';
  console.log(`${String(Math.round(frac * 100)).padStart(5)}   ${bb.padEnd(12)}              ${out.framing.F == null ? '  -  ' : out.framing.F.toFixed(0).padStart(4)}  ${String(out.framing.state).padEnd(11)}  ${out.feedback.message}`);
}
