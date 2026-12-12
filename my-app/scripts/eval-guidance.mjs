// Positioning-guidance evaluation on SYNTHETIC scenes with known plant size.
//   node scripts/eval-guidance.mjs
//
// Ground truth is defined by construction from the true plant size (not from the algorithm):
//   plant height < 30% of the frame  -> expected "closer"
//   plant height 45%..60%            -> expected "ok" (centred)
//   plant height > 80% (wide plant)  -> expected "farther"
// Sizes in the ambiguous bands between those are skipped (the right answer is a judgement call).
// Not real-world accuracy: real photos, real cameras and real plants are NOT represented here.
import { createFrameAnalyzer } from '../src/scan/frameAnalyzer.js';
import { texturedBg, drawPlant, gardenBg } from '../tests/helpers/synth.js';

const W = 192;
const H = 256;
const scenes = {
  'plain wall': (seed) => ({ bg: texturedBg(W, H, [196, 186, 170], 8, seed), cy: 0.5, color: [50, 130, 45] }),
  'garden (plant contrasts)': (seed) => ({ bg: gardenBg(W, H, seed), cy: 0.5, color: [25, 160, 40] }),
  'garden (same colour)': (seed) => ({ bg: gardenBg(W, H, seed), cy: 0.5, color: [50, 130, 45] }),
};
const sizes = [4, 7, 10, 15, 20, 25, 48, 52, 56, 60, 85, 95];
const truthOf = (pct) => (pct < 30 ? 'closer' : pct >= 45 && pct <= 60 ? 'ok' : pct > 80 ? 'farther' : null);
const answerOf = (out) => {
  const k = out.feedback.key;
  if (k === 'too_small') return 'closer';
  if (k === 'too_large') return 'farther';
  if (k === 'ready' || k === 'ok') return 'ok';
  if (k === 'no_subject') return 'undetermined';
  return 'other'; // off_center / cropped / adjust / lighting...
};

const tot = { n: 0, correct: 0, wrong: 0, undetermined: 0, other: 0 };
for (const [name, make] of Object.entries(scenes)) {
  const t = { n: 0, correct: 0, wrong: 0, undetermined: 0, other: 0 };
  for (const seed of [3, 7, 11]) {
    for (const pct of sizes) {
      const truth = truthOf(pct);
      if (!truth) continue;
      const sc = make(seed);
      const ry = (H * pct) / 100 / 2;
      const rx = truth === 'farther' ? ry * 1.15 : ry * 0.75;
      const img = drawPlant(sc.bg, { cx: W / 2, cy: H * sc.cy, rx, ry, seed: 5, color: sc.color });
      const a = createFrameAnalyzer();
      let out;
      for (let i = 0; i < 10; i++) out = a.analyze({ image: img, frameW: W * 4, frameH: H * 4, profileId: 'medium', purposeId: 'identify' });
      const ans = answerOf(out);
      t.n++;
      if (ans === truth) t.correct++;
      else if (ans === "undetermined") { t.undetermined++; if (process.env.EVAL_VERBOSE) console.log("  UND", name, "seed", seed, "size", pct, "truth", truth); }
      else if (ans === 'other') t.other++;
      else { t.wrong++; if (process.env.EVAL_VERBOSE) console.log("  WRONG", name, "seed", seed, "size", pct, "truth", truth, "answer", ans, out.feedback.key, out.framing.F); }
    }
  }
  for (const k of Object.keys(tot)) tot[k] += t[k];
  const answered = t.n - t.undetermined;
  console.log(`${name.padEnd(26)} n=${String(t.n).padStart(2)}  correct ${String(t.correct).padStart(2)}  wrong ${t.wrong}  undetermined ${t.undetermined}  other(off-centre/etc.) ${t.other}   accuracy when answered ${answered ? ((100 * t.correct) / answered).toFixed(0) : '-'}%`);
}
const answeredAll = tot.n - tot.undetermined;
console.log(`\nALL  n=${tot.n}  Guidance Accuracy = ${((100 * tot.correct) / tot.n).toFixed(1)}%  (correct/total)`);
console.log(`     wrong-direction/wrong-state instructions: ${tot.wrong} (${((100 * tot.wrong) / tot.n).toFixed(1)}%)   undetermined: ${tot.undetermined}   other: ${tot.other}`);
console.log(`     accuracy when the scanner commits to an answer: ${((100 * tot.correct) / Math.max(1, answeredAll)).toFixed(1)}%`);
