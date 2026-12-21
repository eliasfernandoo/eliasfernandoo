// Gera assets/banner-dark.svg e assets/banner-light.svg (sem dependências).
// Uso: node tools/build-banner.mjs [source/avatar40.rgb]   (foto opcional: 40x40, rgb24 cru, fundo cinza liso)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NAME = 'ELIAS';
const PROMPT = ['elias', 'dev', './whoami'];
const TAGLINE = 'Analista de TI @ N-MultiFibra · Desenvolvimento Full Stack';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const photoPath = process.argv[2];
const photo = photoPath && existsSync(photoPath) ? readFileSync(photoPath) : null;

const FONT = {
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
};

const THEMES = {
  dark: {
    bg: '#0a0a0b', ghost: '#18181b', text: '#e8e8ea', muted: '#7d7d85',
    reds: ['#4a0b10', '#7d0f17', '#b3121d', '#e11520', '#ff2d3a'],
  },
  light: {
    bg: '#fafafa', ghost: '#ebebee', invert: true, text: '#16161a', muted: '#6a6a72',
    reds: ['#f2b4b8', '#e2757c', '#cc3b45', '#b00f1c', '#8a0a14'],
  },
};

// Aleatório determinístico: o SVG sai igual a cada execução (diff limpo no git).
let seed = 20260221;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const PITCH = 14, CELL = 11;
const PH_PITCH = 5, PH_CELL = 4, PH_N = 40;
const W = 900, H = 290;

function build(t) {
  seed = 20260221;
  const out = [];
  const pushCell = (x, y, size, color, delay) =>
    out.push(`<rect class="c" x="${x}" y="${y}" width="${size}" height="${size}" rx="1" fill="${color}" style="animation-delay:${delay.toFixed(2)}s"/>`);
  const ghost = (x, y, size) =>
    out.push(`<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="1" fill="${t.ghost}"/>`);

  let nameX = 48;
  let nameY = 80;
  if (photo) {
    const px = 48, py = 56;
    const rgb = (i) => [photo[i * 3], photo[i * 3 + 1], photo[i * 3 + 2]];
    const lum = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    const sat = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
    // parede = cinza sem cor e de brilho médio; pele, cabelo, barba e roupa saem disso
    const isWall = (c) => sat(c) < 0.16 && lum(c) > 80 && lum(c) < 190;
    for (let r = 0; r < PH_N; r++) for (let c = 0; c < PH_N; c++) {
      const v = rgb(r * PH_N + c);
      const x = px + c * PH_PITCH, y = py + r * PH_PITCH;
      const lit = (rr, cc) => rr >= 0 && cc >= 0 && rr < PH_N && cc < PH_N && !isWall(rgb(rr * PH_N + cc));
      const isolated = ![[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dr, dc]) => lit(r + dr, c + dc));
      if (isWall(v) || isolated) { ghost(x, y, PH_CELL); continue; }
      // pele clara = vermelho forte; cabelo/contorno escuros = vermelho fundo
      const lvl = Math.max(1, Math.min(4, Math.floor((lum(v) / 255) * 5.2 - 0.1)));
      pushCell(x, y, PH_CELL, t.reds[t.invert ? 5 - lvl : lvl], 0.2 + rnd() * 1.6);
    }
    nameX = px + PH_N * PH_PITCH + 44;
    nameY = py + Math.round((PH_N * PH_PITCH - 7 * PITCH) / 2) - 14;
  }

  let col = 0;
  for (const ch of NAME) {
    const glyph = FONT[ch];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      const x = nameX + (col + c) * PITCH, y = nameY + r * PITCH;
      if (glyph[r][c] === '1') {
        const color = t.reds[rnd() < 0.7 ? 4 : 3 - Math.floor(rnd() * 2)];
        pushCell(x, y, CELL, color, 0.3 + rnd() * 1.5);
      } else ghost(x, y, CELL);
    }
    col += 6;
  }

  const tagY = nameY + 7 * PITCH + 34;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">Elias Fernando</title>
<desc id="d">${esc(TAGLINE)}. Banner em quadrados vermelhos que acendem um a um, no estilo do gráfico de contribuições do GitHub.</desc>
<style>
.mono{font:15px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.c{opacity:0;animation:on .3s ease-out forwards}
.fade{opacity:0;animation:on .6s ease-out 2s forwards}
.cur{opacity:0;animation:on .01s 2.2s forwards,blink 1.1s steps(1) 2.2s infinite}
@keyframes on{to{opacity:1}}
@keyframes blink{50%{opacity:0}}
@media (prefers-reduced-motion:reduce){.c,.fade{animation:none;opacity:1}.cur{animation:none;opacity:1}}
</style>
<rect width="${W}" height="${H}" rx="10" fill="${t.bg}"/>
<rect x="24" y="24" width="10" height="10" rx="1" fill="${t.reds[4]}"/>
<text class="mono" x="44" y="34"><tspan fill="${t.reds[4]}">${PROMPT[0]}</tspan><tspan fill="${t.muted}">@</tspan><tspan fill="${t.text}">${PROMPT[1]}</tspan><tspan fill="${t.muted}">:~$ </tspan><tspan fill="${t.text}">${PROMPT[2]}</tspan></text>
${out.join('\n')}
<text class="mono fade" x="${nameX}" y="${tagY}" fill="${t.text}" textLength="${TAGLINE.length * 9}" lengthAdjust="spacingAndGlyphs">${esc(TAGLINE)}</text>
<rect class="cur" x="${nameX + TAGLINE.length * 9 + 6}" y="${tagY - 13}" width="9" height="17" fill="${t.reds[4]}"/>
</svg>
`;
}

// um tema só (escuro): o cartão escuro fica igual no GitHub claro e no escuro
for (const theme of [THEMES.dark]) {
  const file = join(root, 'assets', 'banner.svg');
  writeFileSync(file, build(theme));
  console.log('ok', file);
}
