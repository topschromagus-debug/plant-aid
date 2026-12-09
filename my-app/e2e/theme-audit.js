// Shared runtime contrast audit: measures REAL computed colours in the browser.
// Skips text over images/gradients (background unknowable) and hidden elements.
export const auditPage = () => {
  // Chrome returns Tailwind v4 colours as oklch()/color(); normalise any CSS colour via a canvas.
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  const parse = (c) => {
    if (!c || c === 'transparent') return [0, 0, 0, 0];
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c;
    const first = cx.fillStyle; cx.fillStyle = '#fff'; cx.fillStyle = c;
    if (first !== cx.fillStyle) return null; // unparseable
    cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data;
    // alpha: probe over transparent canvas keeps premultiplied alpha
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const over = (fg, bg) => [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1);
  const dark = document.documentElement.classList.contains('dark');
  const pageBg = dark ? [15, 15, 15, 1] : [251, 248, 255, 1];

  const effectiveBg = (el) => {
    const stack = [];
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== 'none' || n.tagName === 'IMG' || n.tagName === 'VIDEO') return null; // unknown
      const c = parse(cs.backgroundColor);
      if (c && c[3] > 0) { stack.push(c); if (c[3] === 1) break; }
    }
    let bg = pageBg;
    for (let i = stack.length - 1; i >= 0; i--) bg = over(stack[i], bg);
    return bg;
  };

  const out = [];
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = walker.nextNode());) {
    const txt = t.nodeValue.trim();
    if (txt.length < 2) continue;
    const el = t.parentElement;
    if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
    if (el.closest('[aria-hidden="true"]')) continue;
    const bg = effectiveBg(el); if (!bg) continue;
    let fg = parse(cs.color); if (!fg) continue;
    let op = 1; for (let n = el; n; n = n.parentElement) op *= +getComputedStyle(n).opacity;
    fg = over([fg[0], fg[1], fg[2], fg[3] * op], bg);
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const cr = ratio(fg, bg);
    if (cr < (large ? 3 : 4.5)) {
      const key = `${el.tagName}.${String(el.className).slice(0, 70)}|${txt.slice(0, 24)}`;
      if (seen.has(key)) continue; seen.add(key);
      out.push({ ratio: +cr.toFixed(2), text: txt.slice(0, 40), cls: String(el.className).slice(0, 90), fg: cs.color, bg: `rgb(${bg.slice(0, 3).map(Math.round)})` });
    }
  }
  return out.sort((a, b) => a.ratio - b.ratio);
};
