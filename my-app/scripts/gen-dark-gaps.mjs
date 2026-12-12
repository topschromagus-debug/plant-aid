// Generates src/styles/dark-gaps.css — dark-mode remap for utility classes the base layer
// in index.css does not cover. Run: node scripts/gen-dark-gaps.mjs
// Every text value targets >= 4.5:1 on the dark card (#1c1c1f) and subtle (#26262b) surfaces.
import fs from 'fs';

const esc = (c) => c.replace(/([[\]#/:.])/g, '\\$1');
const T = (cls, val) => ['color', cls, val];
const B = (cls, val) => ['background-color', cls, val];
const R = (cls, val) => ['border-color', cls, val];

const rows = [
  // ---- text ----
  T('text-[#78767b]', '#a3a1a8'), T('text-[#47464a]/70', '#a3a3ab'), T('text-[#47464a]/50', '#9a9aa3'), T('text-[#47464a]/40', '#9a9aa3'),
  T('text-zinc-400/60', '#8e8e97'), T('text-zinc-400/50', '#8e8e97'),
  T('text-neutral-800', '#e4e4e7'), T('text-neutral-600', '#b4b4bc'), T('text-neutral-500', '#a1a1aa'), T('text-zinc-950', '#fafafa'),
  T('text-red-500', '#f87171'), T('text-red-800', '#fecaca'), T('text-red-900', '#fecaca'), T('text-[#93000a]', '#fca5a5'),
  T('text-amber-800', '#fde68a'), T('text-orange-800', '#fed7aa'), T('text-orange-700', '#fdba74'),
  T('text-lime-800', '#d9f99d'), T('text-lime-600', '#a3e635'),
  T('text-sky-800', '#bae6fd'), T('text-sky-700', '#7dd3fc'), T('text-blue-600', '#60a5fa'),
  T('text-violet-600', '#a78bfa'), T('text-purple-700', '#d8b4fe'), T('text-[#6c5ce7]', '#a29bfe'),
  T('text-pink-700', '#f9a8d4'), T('text-teal-600', '#2dd4bf'),
  T('text-[#1b6b51]/60', 'rgba(79,199,155,.7)'),
  T('hover:text-emerald-600', '#34d399'), T('hover:text-emerald-700', '#6ee7b7'), T('hover:text-emerald-800', '#a7f3d0'),
  T('hover:text-[#1b6b51]', '#4fc79b'), T('hover:text-[#237157]', '#86e0bb'), T('hover:text-[#00513b]', '#86e0bb'),
  T('hover:text-[#47464a]', '#e4e4e7'), T('hover:text-[#1a1b22]', '#f4f4f5'),
  T('hover:text-zinc-500', '#d4d4d8'), T('hover:text-zinc-600', '#d4d4d8'), T('hover:text-zinc-800', '#f4f4f5'), T('hover:text-zinc-900', '#fafafa'),
  T('hover:text-red-500', '#fca5a5'), T('hover:text-red-600', '#fca5a5'), T('hover:text-amber-700', '#fcd34d'),
  T('group-hover:text-emerald-600', '#34d399'), T('group-hover:text-[#1b6b51]', '#4fc79b'),
  // placeholders
  T('placeholder:text-[#78767b]', '#9a9aa3'), T('placeholder:text-zinc-400', '#9a9aa3'), T('placeholder:text-zinc-300', '#9a9aa3'),
  T('placeholder:text-[#c8c5ca]', '#9a9aa3'), T('placeholder:text-[#47464a]/40', '#9a9aa3'),
  // ---- backgrounds ----
  B('bg-neutral-50', '#202024'), B('bg-neutral-50/50', '#202024'), B('bg-zinc-50/50', '#202024'), B('bg-neutral-100', '#27272a'), B('bg-zinc-300', '#3f3f46'),
  B('bg-[#e3e1ec]', '#2e2e34'),
  B('bg-amber-100', 'rgba(245,158,11,.20)'), B('bg-blue-50', 'rgba(59,130,246,.12)'), B('bg-violet-50', 'rgba(139,92,246,.12)'),
  B('bg-teal-50', 'rgba(20,184,166,.12)'), B('bg-pink-50', 'rgba(236,72,153,.12)'),
  B('bg-[#fef2f2]', 'rgba(239,68,68,.12)'), B('bg-red-50/40', 'rgba(239,68,68,.10)'), B('bg-[#ffdad6]/40', 'rgba(239,68,68,.14)'), B('bg-[#ffdad6]', 'rgba(239,68,68,.22)'),
  B('bg-[#e8f5e9]', 'rgba(52,211,153,.12)'), B('bg-emerald-50/20', 'rgba(16,185,129,.08)'), B('bg-emerald-50/60', 'rgba(16,185,129,.10)'), B('bg-emerald-50/70', 'rgba(16,185,129,.10)'),
  B('bg-emerald-100/30', 'rgba(16,185,129,.12)'), B('bg-emerald-200/20', 'rgba(16,185,129,.12)'),
  B('hover:bg-[#f0eff9]', '#26262b'), B('hover:bg-[#e0dff0]', '#2e2e34'), B('hover:bg-neutral-50', '#26262b'), B('hover:bg-neutral-50/70', '#26262b'),
  B('hover:bg-zinc-50/60', '#26262b'), B('hover:bg-emerald-50/30', 'rgba(16,185,129,.10)'), B('hover:bg-emerald-50/50', 'rgba(16,185,129,.12)'),
  B('hover:bg-emerald-100', 'rgba(16,185,129,.20)'), B('active:bg-zinc-100', '#2e2e34'), B('active:bg-red-100', 'rgba(239,68,68,.20)'),
  B('hover:bg-[#fbf8ff]', '#26262b'),
  // ---- borders ----
  R('border-red-200', 'rgba(239,68,68,.35)'), R('border-red-400', 'rgba(248,113,113,.6)'), R('border-sky-100', 'rgba(14,165,233,.28)'), R('border-sky-200', 'rgba(14,165,233,.35)'),
  R('border-lime-100', 'rgba(132,204,22,.28)'), R('border-lime-200', 'rgba(132,204,22,.35)'), R('border-purple-100', 'rgba(168,85,247,.28)'), R('border-purple-200', 'rgba(168,85,247,.35)'),
  R('border-violet-100', 'rgba(139,92,246,.28)'), R('border-violet-200', 'rgba(139,92,246,.35)'), R('border-orange-200', 'rgba(249,115,22,.35)'), R('border-amber-300', 'rgba(245,158,11,.45)'),
  R('border-pink-100', 'rgba(236,72,153,.28)'), R('border-emerald-300', 'rgba(16,185,129,.45)'), R('border-emerald-300/60', 'rgba(16,185,129,.35)'), R('border-emerald-100/50', 'rgba(16,185,129,.2)'),
  R('border-[#d1fae5]', 'rgba(16,185,129,.28)'), R('border-[#d1fae5]/60', 'rgba(16,185,129,.22)'),
  R('border-neutral-100', 'rgba(255,255,255,.07)'), R('border-neutral-100/80', 'rgba(255,255,255,.07)'), R('border-neutral-200', 'rgba(255,255,255,.10)'),
  R('border-neutral-200/70', 'rgba(255,255,255,.09)'), R('border-neutral-200/40', 'rgba(255,255,255,.07)'),
  R('border-neutral-300', 'rgba(255,255,255,.16)'), R('border-zinc-300', 'rgba(255,255,255,.16)'),
  R('border-[#e8e7f1]', 'rgba(255,255,255,.09)'), R('border-[#eeedf7]', 'rgba(255,255,255,.08)'), R('border-[#f0eff9]', 'rgba(255,255,255,.08)'), R('border-[#e8e4fb]', 'rgba(255,255,255,.08)'),
  R('border-[#47464a]', 'rgba(255,255,255,.30)'), R('border-[#ba1a1a]/10', 'rgba(239,68,68,.25)'),
  R('hover:border-[#c8c5ca]', 'rgba(255,255,255,.22)'), R('hover:border-[#c8c5ca]/60', 'rgba(255,255,255,.18)'), R('hover:border-neutral-300', 'rgba(255,255,255,.22)'), R('hover:border-zinc-400', 'rgba(255,255,255,.28)'),
  R('hover:border-emerald-200', 'rgba(16,185,129,.40)'), R('hover:border-emerald-300', 'rgba(16,185,129,.50)'),
];

const guard = (prop, cls) => {
  const base = prop === 'color' ? 'text' : prop === 'background-color' ? 'bg' : 'border';
  const m = cls.match(/^(hover|active|group-hover):/);
  return `:not([class*="dark:${m ? m[1] + ':' : ''}${base}-"])`;
};
const sel = (cls, prop) => {
  const m = cls.match(/^(hover|active|group-hover|focus):/);
  const pre = m ? m[1] : null;
  if (pre === 'group-hover') return `:where(.dark) .group:hover .${esc(cls)}${guard(prop, cls)}`;
  const pseudo = pre === 'hover' ? ':hover' : pre === 'active' ? ':active' : '';
  return `:where(.dark) .${esc(cls)}${pseudo}${guard(prop, cls)}`;
};

let out = `/* Dark-mode remap, part 2 — closes the gaps left by the base layer in index.css.
   GENERATED by scripts/gen-dark-gaps.mjs: edit the table there, not this file.
   Text values target >= 4.5:1 on the dark card (#1c1c1f) and subtle (#26262b) surfaces.
   Rules skip elements that declare their own dark: utility. */\n`;
for (const [prop, cls, val] of rows) out += `${sel(cls, prop)} { ${prop}: ${val}; }\n`;
out += `:where(.dark) :is(.divide-neutral-100, .divide-\\[\\#eeedf7\\], .divide-\\[\\#c8c5ca\\]\\/20) > :not(:last-child) { border-color: rgba(255,255,255,.08); }\n`;

fs.writeFileSync('src/styles/dark-gaps.css', out);
console.log(rows.length, 'rules written');
