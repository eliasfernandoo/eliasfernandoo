// Gera os cartões de texto no mesmo visual escuro do banner:
// assets/about.svg (git log --graph), assets/projects.svg e assets/push.svg.
// Uso: node tools/build-cards.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const T = { bg: '#0a0a0b', ghost: '#18181b', text: '#e8e8ea', muted: '#7d7d85', red: '#ff2d3a', red2: '#b3121d' };
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// genérico de propósito: os projetos da empresa são privados
const NOW = 'em andamento: sistemas internos, web e mobile';

const LOG = [
  ['4f2a9c1', true, 'analista de TI na N-MultiFibra · arquitetura de software e full stack'],
  ['e7b0d19', false, 'arquitetura: banco, segurança, APIs, falhas e organização antes do código'],
  ['8b7d3e0', false, 'APIs em Node.js e TypeScript com Prisma, MySQL e PostgreSQL'],
  ['c91e5a7', false, 'painéis web em Next.js e React'],
  ['a5d2f48', false, 'app mobile em React Native com Expo'],
  ['0d3f6b2', false, 'init: analista de TI'],
];

const head = (W, H, title, desc) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<style>
.m{font:14px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.c{opacity:0;animation:on .4s ease-out forwards}
@keyframes on{to{opacity:1}}
@media (prefers-reduced-motion:reduce){.c{animation:none;opacity:1}}
</style>
<rect width="${W}" height="${H}" rx="10" fill="${T.bg}"/>
`;

function about() {
  const W = 900, row = 34, y0 = 92, H = y0 + LOG.length * row - 6;
  const o = [head(W, H, 'about: git log --graph', [NOW, ...LOG.map(([, , m]) => m)].join('. '))];
  o.push(`<text class="m" x="40" y="38"><tspan fill="${T.red}">$</tspan><tspan fill="${T.text}"> git status</tspan></text>`);
  o.push(`<text class="m c" x="40" y="62" style="animation-delay:.05s"><tspan fill="${T.muted}">On branch main ·</tspan> <tspan fill="${T.text}">${esc(NOW)}</tspan></text>`);
  o.push(`<line class="c" x1="52" y1="${y0 - 5}" x2="52" y2="${y0 + (LOG.length - 1) * row - 5}" stroke="${T.red2}" stroke-width="2" style="animation-delay:.1s"/>`);
  LOG.forEach(([hash, headRef, msg], i) => {
    const y = y0 + i * row, d = (0.2 + i * 0.18).toFixed(2);
    o.push(`<g class="c" style="animation-delay:${d}s">`);
    o.push(`<rect x="46" y="${y - 11}" width="12" height="12" rx="2" fill="${i === 0 ? T.red : T.bg}" stroke="${T.red}" stroke-width="2"/>`);
    o.push(`<text class="m" x="76" y="${y}"><tspan fill="${T.muted}">${hash}</tspan>${headRef ? ` <tspan fill="${T.red}">(HEAD -&gt; main)</tspan>` : ''} <tspan fill="${T.text}">${esc(msg)}</tspan></text>`);
    o.push('</g>');
  });
  return o.join('\n') + '\n</svg>\n';
}

function projects() {
  const W = 900, H = 92;
  const o = [head(W, H, 'projects', '0 repositórios públicos. Todos os projetos são privados no momento.')];
  o.push(`<text class="m" x="40" y="40"><tspan fill="${T.red}">$</tspan><tspan fill="${T.text}"> gh repo list --pinned</tspan></text>`);
  o.push(`<text class="m c" x="40" y="66" fill="${T.muted}" style="animation-delay:.4s">0 repositórios públicos · todos os projetos são privados no momento</text>`);
  return o.join('\n') + '\n</svg>\n';
}

function push() {
  const W = 900, H = 104, N = 48, P = 12, S = 9;
  const o = [head(W, H, 'git push origin main', 'Writing objects: 100%, concluído.')];
  o.push(`<text class="m" x="40" y="40"><tspan fill="${T.red}">$</tspan><tspan fill="${T.text}"> git push origin main</tspan></text>`);
  for (let i = 0; i < N; i++) {
    o.push(`<rect x="${40 + i * P}" y="56" width="${S}" height="${S}" rx="1" fill="${T.ghost}"/>`);
    o.push(`<rect class="c" x="${40 + i * P}" y="56" width="${S}" height="${S}" rx="1" fill="${i < N - 6 ? T.red2 : T.red}" style="animation-delay:${(0.3 + i * 0.035).toFixed(2)}s"/>`);
  }
  o.push(`<text class="m c" x="${40 + N * P + 12}" y="65" fill="${T.text}" style="animation-delay:${(0.3 + N * 0.035).toFixed(2)}s">100% · done</text>`);
  o.push(`<text class="m c" x="40" y="88" fill="${T.muted}" style="font-size:12px;animation-delay:${(0.4 + N * 0.035).toFixed(2)}s">Writing objects: 100%, concluído.</text>`);
  return o.join('\n') + '\n</svg>\n';
}

writeFileSync(join(root, 'assets', 'about.svg'), about());
writeFileSync(join(root, 'assets', 'projects.svg'), projects());
writeFileSync(join(root, 'assets', 'push.svg'), push());
console.log('ok');
