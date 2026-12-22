// Gera assets/stats.svg e assets/streak.svg a partir do calendário de contribuições do GitHub.
// Uso: node tools/build-stats.mjs [usuario=eliasfernandoo]
// Token: GH_TOKEN ou GITHUB_TOKEN (no Actions, o token do próprio workflow basta); localmente, cai no `gh auth token`.
// Com "Private contributions" ligado no perfil, o calendário traz os privados só como números por dia:
// nenhum nome de repositório entra aqui. As linguagens vêm de tools/languages.json (fixo, ver build-languages.mjs).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const USER = process.argv[2] || 'eliasfernandoo';
const token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN
  || execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

// ---------- coleta ----------
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-stats' },
  body: JSON.stringify({ query: `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`, variables: { login: USER } }),
});
const json = await res.json();
const cal = json?.data?.user?.contributionsCollection?.contributionCalendar;
if (!res.ok || !cal) { console.error('Falha ao ler o calendário de contribuições.', res.status, json?.errors?.[0]?.message ?? ''); process.exit(1); }

const days = {};
for (const w of cal.weeks) for (const d of w.contributionDays) days[d.date] = d.contributionCount;
const dates = Object.keys(days).sort();
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = parse(dates[dates.length - 1]);
const start = new Date(today); start.setDate(start.getDate() - start.getDay() - 52 * 7); // 53 colunas, domingo a sábado

const total = cal.totalContributions;
const all = dates.map((d) => days[d]);
let longest = 0, run_ = 0;
for (const n of all) { run_ = n > 0 ? run_ + 1 : 0; longest = Math.max(longest, run_); }
const activeDays = all.filter((n) => n > 0).length;
const activeWeeks = cal.weeks.filter((w) => w.contributionDays.some((d) => d.contributionCount > 0)).length;
const langs = JSON.parse(readFileSync(join(root, 'tools', 'languages.json'), 'utf8')).languages;
const updated = `${pad(today.getDate())}/${pad(today.getMonth() + 1)}/${today.getFullYear()}`;

// ---------- render ----------
const T = { bg: '#0a0a0b', ghost: '#18181b', text: '#e8e8ea', muted: '#7d7d85', reds: ['#4a0b10', '#7d0f17', '#b3121d', '#e11520', '#ff2d3a'], other: ['#9a9aa2', '#d9d9de'] };
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nf = new Intl.NumberFormat('pt-BR');
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const head = (W, H, title, desc) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">${title}</title>
<desc id="d">${desc}</desc>
<style>
.m{font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.big{font:700 26px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.c{opacity:0;animation:on .3s ease-out forwards}
@keyframes on{to{opacity:1}}
@media (prefers-reduced-motion:reduce){.c{animation:none;opacity:1}}
</style>
<rect width="${W}" height="${H}" rx="10" fill="${T.bg}"/>
`;
const cell = (x, y, s, fill, delay) => `<rect class="c" x="${x}" y="${y}" width="${s}" height="${s}" rx="1" fill="${fill}" style="animation-delay:${delay.toFixed(2)}s"/>`;
const ghost = (x, y, s) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="1" fill="${T.ghost}"/>`;

function renderStats() {
  seed = 7;
  const W = 900, H = 320, base = 262, S = 14, P = 16, MAXH = 11, BW = 2 * P + S, GAP = 128;
  const bars = [['contribuições', total], ['dias ativos', activeDays], ['semanas ativas', activeWeeks], ['maior sequência', longest]];
  const maxv = Math.max(...bars.map(([, v]) => v), 1);
  const o = [head(W, H, 'Estatísticas dos últimos 12 meses',
    `Barras de quadrados com ${bars.map(([n, v]) => `${v} ${n}`).join(', ')} e distribuição de linguagens por arquivos.`)];
  o.push(`<text class="m" x="48" y="34" fill="${T.muted}">últimos 12 meses · inclui repositórios privados</text>`);
  o.push(`<text class="m" x="48" y="54" fill="${T.text}">atualizado em ${updated}</text>`);
  bars.forEach(([label, v], i) => {
    const bx = 48 + i * GAP;
    const h = v > 0 ? Math.max(1, Math.round(MAXH * Math.log1p(v) / Math.log1p(maxv))) : 0;
    for (let k = 0; k < h; k++) {
      const lvl = 1 + Math.round((k / Math.max(1, h - 1)) * 3.4);
      for (let col = 0; col < 3; col++) o.push(cell(bx + col * P, base - (k + 1) * P, S, T.reds[Math.min(4, h === 1 ? 4 : lvl)], 0.2 + i * 0.12 + k * 0.05 + rnd() * 0.05));
    }
    if (h === 0) for (let col = 0; col < 3; col++) o.push(ghost(bx + col * P, base - P, S));
    const top = base - Math.max(h, 1) * P;
    o.push(`<text class="m" x="${bx + BW / 2}" y="${top - 8}" text-anchor="middle" fill="${T.text}" font-weight="700">${nf.format(v)}</text>`);
    o.push(`<text class="m" x="${bx + BW / 2}" y="${base + 22}" text-anchor="middle" fill="${T.muted}" style="font-size:11px">${label}</text>`);
  });
  // waffle de linguagens (arquivos versionados)
  const top = langs.slice(0, 5), rest = langs.slice(5).reduce((a, l) => a + l.pct, 0);
  const legend = [...top, ...(rest > 0.4 ? [{ name: 'outras', pct: rest }] : [])];
  const colors = [T.reds[4], T.reds[3], T.reds[2], T.reds[1], T.other[0], T.other[1]];
  const counts = legend.map((l) => Math.max(1, Math.round(l.pct)));
  while (counts.reduce((a, b) => a + b, 0) > 100) counts[counts.indexOf(Math.max(...counts))]--;
  while (counts.reduce((a, b) => a + b, 0) < 100) counts[0]++;
  const wx = 580, wy = 74, wP = 15, wS = 12;
  o.push(`<text class="m" x="${wx}" y="34" fill="${T.muted}">linguagens · % dos arquivos</text>`);
  let idx = 0;
  counts.forEach((n, li) => { for (let k = 0; k < n; k++, idx++) {
    const r = Math.floor(idx / 10), c = idx % 10;
    o.push(cell(wx + c * wP, wy + r * wP, wS, colors[li], 0.3 + r * 0.07 + rnd() * 0.1));
  } });
  legend.forEach((l, i) => {
    const ly = wy + 10 + i * 24;
    o.push(`<rect x="${wx + 170}" y="${ly - 10}" width="10" height="10" rx="1" fill="${colors[i]}"/>`);
    o.push(`<text class="m" x="${wx + 188}" y="${ly}" fill="${T.text}">${l.name}</text>`);
    o.push(`<text class="m" x="${W - 28}" y="${ly}" text-anchor="end" fill="${T.muted}">${l.pct.toFixed(1).replace('.', ',')}%</text>`);
  });
  return o.join('\n') + '\n</svg>\n';
}

function renderStreak() {
  seed = 11;
  const W = 900, H = 232, x0 = 64, y0 = 64, P = 12, S = 10;
  const o = [head(W, H, 'Contribuições e sequência', `Calendário de ${nf.format(total)} contribuições nos últimos 12 meses, ${activeDays} dias ativos e maior sequência de ${longest} dias.`)];
  const nz = all.filter((n) => n > 0).sort((a, b) => a - b);
  const q = (p) => nz[Math.min(nz.length - 1, Math.floor(nz.length * p))] || 1;
  const cut = [q(0.25), q(0.5), q(0.75)];
  const level = (n) => (n === 0 ? 0 : n <= cut[0] ? 1 : n <= cut[1] ? 2 : n <= cut[2] ? 3 : 4);
  let prevMonth = -1, lastLabel = -9;
  for (let w = 0; w < 53; w++) {
    const colStart = new Date(start); colStart.setDate(colStart.getDate() + w * 7);
    if (colStart.getMonth() !== prevMonth && w < 51 && w - lastLabel >= 3) {
      o.push(`<text class="m" x="${x0 + w * P}" y="${y0 - 10}" fill="${T.muted}" style="font-size:11px">${MONTHS[colStart.getMonth()]}</text>`);
      prevMonth = colStart.getMonth(); lastLabel = w;
    }
    for (let r = 0; r < 7; r++) {
      const d = new Date(colStart); d.setDate(d.getDate() + r);
      if (d > today) continue;
      const n = days[fmt(d)] || 0, x = x0 + w * P, y = y0 + r * P, lv = level(n);
      o.push(lv === 0 ? ghost(x, y, S) : cell(x, y, S, T.reds[lv], w * 0.03 + rnd() * 0.15));
    }
  }
  [['seg', 1], ['qua', 3], ['sex', 5]].forEach(([l, r]) => o.push(`<text class="m" x="${x0 - 8}" y="${y0 + r * P + 9}" text-anchor="end" fill="${T.muted}" style="font-size:11px">${l}</text>`));
  const mx = 730;
  [[`${activeDays}`, 'dias ativos em 12 meses'], [`${longest}`, 'dias · maior sequência'], [nf.format(total), 'contribuições em 12 meses']].forEach(([v, l], i) => {
    const my = 78 + i * 56;
    o.push(`<text class="big" x="${mx}" y="${my}" fill="${T.reds[4]}">${v}</text>`);
    o.push(`<text class="m" x="${mx}" y="${my + 18}" fill="${T.muted}" style="font-size:11px">${l}</text>`);
  });
  o.push(`<text class="m" x="${x0}" y="${y0 + 7 * P + 28}" fill="${T.muted}" style="font-size:11px">menos</text>`);
  [0, 1, 2, 3, 4].forEach((lv, i) => o.push(lv === 0 ? ghost(x0 + 40 + i * P, y0 + 7 * P + 19, S) : `<rect x="${x0 + 40 + i * P}" y="${y0 + 7 * P + 19}" width="${S}" height="${S}" rx="1" fill="${T.reds[lv]}"/>`));
  o.push(`<text class="m" x="${x0 + 40 + 5 * P + 6}" y="${y0 + 7 * P + 28}" fill="${T.muted}" style="font-size:11px">mais</text>`);
  return o.join('\n') + '\n</svg>\n';
}

writeFileSync(join(root, 'assets', 'stats.svg'), renderStats());
writeFileSync(join(root, 'assets', 'streak.svg'), renderStreak());
console.log(JSON.stringify({ updated, total, activeDays, activeWeeks, longest }));
