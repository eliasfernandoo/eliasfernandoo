// Gera data/stats.json e assets/{stats,streak}-{dark,light}.svg a partir do histórico de git local.
// Uso: node tools/build-stats.mjs <pasta-com-os-repositorios> [autor=eliasfernandoo]
// Só números entram nos arquivos gerados: nenhum nome de repositório ou de arquivo.
import { execFileSync } from 'node:child_process';
import { readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPOS_DIR = process.argv[2];
const AUTHOR = process.argv[3] || 'eliasfernandoo';
if (!REPOS_DIR) { console.error('Informe a pasta dos repositórios.'); process.exit(1); }

const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// ---------- janela: 53 semanas começando no domingo, terminando hoje ----------
const today = new Date(); today.setHours(0, 0, 0, 0);
const start = new Date(today); start.setDate(start.getDate() - start.getDay() - 52 * 7);
const startStr = fmt(start), todayStr = fmt(today);
const windowFrom = new Date(today); windowFrom.setFullYear(windowFrom.getFullYear() - 1); windowFrom.setDate(windowFrom.getDate() + 1);
const windowFromStr = fmt(windowFrom);

// ---------- coleta ----------
const EXT = { ts: 'TypeScript', tsx: 'TypeScript', js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  sql: 'SQL', prisma: 'Prisma', css: 'CSS', scss: 'CSS', java: 'Java', py: 'Python', kt: 'Kotlin' };
const commits = new Map(); // hash -> data (dedupe entre cópias do mesmo repositório)
const seenRoots = new Set();
const langFiles = {};
let reposTouched = 0, reposPrivate = 0;

for (const name of readdirSync(REPOS_DIR)) {
  const dir = join(REPOS_DIR, name);
  if (!existsSync(join(dir, '.git'))) continue;
  let rootHash;
  try { rootHash = run('git', ['rev-list', '--max-parents=0', 'HEAD'], dir).split('\n')[0].trim(); } catch { continue; }
  if (!rootHash || seenRoots.has(rootHash)) continue;
  seenRoots.add(rootHash);
  let mine = [];
  try {
    mine = run('git', ['log', '--all', `--author=${AUTHOR}`, '--format=%H%x09%ad', '--date=short'], dir)
      .split('\n').filter(Boolean).map((l) => l.split('\t'));
  } catch { continue; }
  if (!mine.length) continue;
  let inWindow = false;
  for (const [h, d] of mine) if (!commits.has(h)) { commits.set(h, d); if (d >= windowFromStr) inWindow = true; }
  if (inWindow) {
    reposTouched++;
    // visibilidade: só a contagem é usada. Se não der para saber, conta como privado (lado seguro).
    let isPrivate = true;
    try {
      const m = run('git', ['remote', 'get-url', 'origin'], dir).trim().match(/github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?$/);
      if (m) isPrivate = run('gh', ['api', `repos/${m[1]}/${m[2]}`, '--jq', '.private'], root).trim() !== 'false';
    } catch { /* mantém privado */ }
    if (isPrivate) reposPrivate++;
  }
  for (const f of run('git', ['ls-files'], dir).split('\n')) {
    const m = f.match(/\.([A-Za-z0-9]+)$/);
    const lang = m && EXT[m[1].toLowerCase()];
    if (lang) langFiles[lang] = (langFiles[lang] || 0) + 1;
  }
}

const days = {};
for (const d of commits.values()) if (d >= startStr && d <= todayStr) days[d] = (days[d] || 0) + 1;
const commits12m = [...commits.values()].filter((d) => d >= windowFromStr && d <= todayStr).length;

// PRs e issues dos últimos 12 meses (busca do GitHub; falha = barra omitida)
const ghCount = (kind) => {
  try {
    const q = `author:${AUTHOR}+type:${kind}+created:>=${windowFromStr}`;
    return Number(run('gh', ['api', `search/issues?q=${q}`, '--jq', '.total_count'], root).trim());
  } catch { return null; }
};
const prs12m = ghCount('pr');
const issues12m = ghCount('issue');

// ---------- sequências ----------
const all = [];
for (let d = new Date(windowFrom); d <= today; d.setDate(d.getDate() + 1)) all.push(days[fmt(d)] || 0);
let longest = 0, run_ = 0;
for (const n of all) { run_ = n > 0 ? run_ + 1 : 0; longest = Math.max(longest, run_); }
let current = 0;
for (let i = all.length - 1; i >= 0; i--) {
  if (all[i] > 0) current++;
  else if (i === all.length - 1) continue; // hoje ainda pode não ter commit
  else break;
}
const activeDays = all.filter((n) => n > 0).length;

const totalLang = Object.values(langFiles).reduce((a, b) => a + b, 0) || 1;
const langs = Object.entries(langFiles).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, pct: (n / totalLang) * 100 }));

const stats = { generatedAt: todayStr, window: [windowFromStr, todayStr], commits12m, prs12m, issues12m,
  repos12m: reposTouched, reposPrivate12m: reposPrivate, activeDays, currentStreak: current, longestStreak: longest, languages: langs.map((l) => ({ ...l, pct: +l.pct.toFixed(1) })), days };
mkdirSync(join(root, 'data'), { recursive: true });
writeFileSync(join(root, 'data', 'stats.json'), JSON.stringify(stats, null, 1));

// ---------- render ----------
const THEMES = {
  dark: { bg: '#0a0a0b', ghost: '#18181b', text: '#e8e8ea', muted: '#7d7d85', reds: ['#4a0b10', '#7d0f17', '#b3121d', '#e11520', '#ff2d3a'], other: ['#9a9aa2', '#d9d9de'] },
  light: { bg: '#fafafa', ghost: '#ebebee', invert: true, text: '#16161a', muted: '#6a6a72', reds: ['#f2b4b8', '#e2757c', '#cc3b45', '#b00f1c', '#8a0a14'], other: ['#8a8a92', '#3a3a42'] },
};
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const nf = new Intl.NumberFormat('pt-BR');
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const head = (W, H, title, desc, t) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">${title}</title>
<desc id="d">${desc}</desc>
<style>
.m{font:12px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.big{font:700 26px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.c{opacity:0;animation:on .3s ease-out forwards}
@keyframes on{to{opacity:1}}
@media (prefers-reduced-motion:reduce){.c{animation:none;opacity:1}}
</style>
<rect width="${W}" height="${H}" rx="10" fill="${t.bg}"/>
`;
const cell = (x, y, s, fill, delay) => `<rect class="c" x="${x}" y="${y}" width="${s}" height="${s}" rx="1" fill="${fill}" style="animation-delay:${delay.toFixed(2)}s"/>`;
const ghost = (x, y, s, t) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="1" fill="${t.ghost}"/>`;

function renderStats(t) {
  seed = 7;
  const W = 900, H = 320, base = 262, S = 14, P = 16, MAXH = 11, BW = 2 * P + S;
  const bars = [['commits', commits12m], ['PRs', prs12m], ['issues', issues12m], ['repos', reposTouched], ['dias ativos', activeDays]].filter(([, v]) => v !== null);
  const maxv = Math.max(...bars.map(([, v]) => v), 1);
  const o = [head(W, H, 'Estatísticas dos últimos 12 meses',
    `Barras de quadrados com ${bars.map(([n, v]) => `${v} ${n}`).join(', ')} e distribuição de linguagens por arquivos.`, t)];
  o.push(`<text class="m" x="48" y="34" fill="${t.muted}">últimos 12 meses · inclui repositórios privados</text>`);
  o.push(`<text class="m" x="48" y="54" fill="${t.text}">${reposTouched} repositórios · ${reposPrivate} privados</text>`);
  bars.forEach(([label, v], i) => {
    const bx = 48 + i * 104;
    const h = v > 0 ? Math.max(1, Math.round(MAXH * Math.sqrt(v / maxv))) : 0;
    for (let k = 0; k < h; k++) {
      const lvl = 1 + Math.round((k / Math.max(1, h - 1)) * 3.4);
      for (let col = 0; col < 3; col++) o.push(cell(bx + col * P, base - (k + 1) * P, S, t.reds[Math.min(4, h === 1 ? 4 : lvl)], 0.2 + i * 0.12 + k * 0.05 + rnd() * 0.05));
    }
    if (h === 0) for (let col = 0; col < 3; col++) o.push(ghost(bx + col * P, base - P, S, t));
    const top = base - Math.max(h, 1) * P;
    o.push(`<text class="m" x="${bx + BW / 2}" y="${top - 8}" text-anchor="middle" fill="${t.text}" font-weight="700">${nf.format(v)}</text>`);
    o.push(`<text class="m" x="${bx + BW / 2}" y="${base + 22}" text-anchor="middle" fill="${t.muted}" style="font-size:11px">${label}</text>`);
  });
  // waffle de linguagens (arquivos versionados)
  const top = langs.slice(0, 5), rest = langs.slice(5).reduce((a, l) => a + l.pct, 0);
  const legend = [...top, ...(rest > 0.4 ? [{ name: 'outras', pct: rest }] : [])];
  const colors = [t.reds[4], t.reds[3], t.reds[2], t.reds[1], t.other[0], t.other[1]];
  const counts = legend.map((l) => Math.max(1, Math.round(l.pct)));
  while (counts.reduce((a, b) => a + b, 0) > 100) counts[counts.indexOf(Math.max(...counts))]--;
  while (counts.reduce((a, b) => a + b, 0) < 100) counts[0]++;
  const wx = 580, wy = 74, wP = 15, wS = 12;
  o.push(`<text class="m" x="${wx}" y="34" fill="${t.muted}">linguagens · % dos arquivos</text>`);
  let idx = 0;
  counts.forEach((n, li) => { for (let k = 0; k < n; k++, idx++) {
    const r = Math.floor(idx / 10), c = idx % 10;
    o.push(cell(wx + c * wP, wy + r * wP, wS, colors[li], 0.3 + r * 0.07 + rnd() * 0.1));
  } });
  legend.forEach((l, i) => {
    const ly = wy + 10 + i * 24;
    o.push(`<rect x="${wx + 170}" y="${ly - 10}" width="10" height="10" rx="1" fill="${colors[i]}"/>`);
    o.push(`<text class="m" x="${wx + 188}" y="${ly}" fill="${t.text}">${l.name}</text>`);
    o.push(`<text class="m" x="${W - 28}" y="${ly}" text-anchor="end" fill="${t.muted}">${l.pct.toFixed(1).replace('.', ',')}%</text>`);
  });
  return o.join('\n') + '\n</svg>\n';
}

function renderStreak(t) {
  seed = 11;
  const W = 900, H = 232, x0 = 64, y0 = 64, P = 12, S = 10;
  const o = [head(W, H, 'Contribuições e sequência', `Calendário de ${nf.format(commits12m)} commits nos últimos 12 meses, com sequência atual de ${current} dias e maior sequência de ${longest} dias.`, t)];
  const nz = Object.values(days).filter((n) => n > 0).sort((a, b) => a - b);
  const q = (p) => nz[Math.min(nz.length - 1, Math.floor(nz.length * p))] || 1;
  const cut = [q(0.25), q(0.5), q(0.75)];
  const level = (n) => (n === 0 ? 0 : n <= cut[0] ? 1 : n <= cut[1] ? 2 : n <= cut[2] ? 3 : 4);
  let prevMonth = -1, lastLabel = -9;
  for (let w = 0; w < 53; w++) {
    const colStart = new Date(start); colStart.setDate(colStart.getDate() + w * 7);
    if (colStart.getMonth() !== prevMonth && w < 51 && w - lastLabel >= 3) {
      o.push(`<text class="m" x="${x0 + w * P}" y="${y0 - 10}" fill="${t.muted}" style="font-size:11px">${MONTHS[colStart.getMonth()]}</text>`);
      prevMonth = colStart.getMonth(); lastLabel = w;
    }
    for (let r = 0; r < 7; r++) {
      const d = new Date(colStart); d.setDate(d.getDate() + r);
      if (d > today) continue;
      const n = days[fmt(d)] || 0, x = x0 + w * P, y = y0 + r * P, lv = level(n);
      o.push(lv === 0 ? ghost(x, y, S, t) : cell(x, y, S, t.reds[lv], w * 0.03 + rnd() * 0.15));
    }
  }
  [['seg', 1], ['qua', 3], ['sex', 5]].forEach(([l, r]) => o.push(`<text class="m" x="${x0 - 8}" y="${y0 + r * P + 9}" text-anchor="end" fill="${t.muted}" style="font-size:11px">${l}</text>`));
  const mx = 730;
  [[nf.format(commits12m), 'commits em 12 meses'], [`${current}`, 'dias · sequência atual'], [`${longest}`, 'dias · maior sequência']].forEach(([v, l], i) => {
    const my = 78 + i * 56;
    o.push(`<text class="big" x="${mx}" y="${my}" fill="${t.reds[4]}">${v}</text>`);
    o.push(`<text class="m" x="${mx}" y="${my + 18}" fill="${t.muted}" style="font-size:11px">${l}</text>`);
  });
  o.push(`<text class="m" x="${x0}" y="${y0 + 7 * P + 28}" fill="${t.muted}" style="font-size:11px">menos</text>`);
  [0, 1, 2, 3, 4].forEach((lv, i) => o.push(lv === 0 ? ghost(x0 + 40 + i * P, y0 + 7 * P + 19, S, t) : `<rect x="${x0 + 40 + i * P}" y="${y0 + 7 * P + 19}" width="${S}" height="${S}" rx="1" fill="${t.reds[lv]}"/>`));
  o.push(`<text class="m" x="${x0 + 40 + 5 * P + 6}" y="${y0 + 7 * P + 28}" fill="${t.muted}" style="font-size:11px">mais</text>`);
  return o.join('\n') + '\n</svg>\n';
}

// um tema só (escuro): o cartão escuro fica igual no GitHub claro e no escuro
writeFileSync(join(root, 'assets', 'stats.svg'), renderStats(THEMES.dark));
writeFileSync(join(root, 'assets', 'streak.svg'), renderStreak(THEMES.dark));
console.log(JSON.stringify({ ...stats, days: `${Object.keys(days).length} dias com commit`, languages: stats.languages.slice(0, 6) }, null, 1));
