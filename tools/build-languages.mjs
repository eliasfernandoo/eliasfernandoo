// Atualiza tools/languages.json a partir dos repositórios locais (só rodado na sua máquina).
// Uso: node tools/build-languages.mjs <pasta-com-os-repositorios> [autor=eliasfernandoo]
// Conta arquivos versionados por extensão nos repositórios em que o autor tem commits.
// Só nomes de linguagem e porcentagens vão para o arquivo: nenhum nome de repositório ou de arquivo.
import { execFileSync } from 'node:child_process';
import { readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const REPOS_DIR = process.argv[2];
const AUTHOR = process.argv[3] || 'eliasfernandoo';
if (!REPOS_DIR) { console.error('Informe a pasta dos repositórios.'); process.exit(1); }

const run = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const EXT = { ts: 'TypeScript', tsx: 'TypeScript', js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript',
  sql: 'SQL', prisma: 'Prisma', css: 'CSS', scss: 'CSS', java: 'Java', py: 'Python', kt: 'Kotlin' };
const seenRoots = new Set();
const files = {};

for (const name of readdirSync(REPOS_DIR)) {
  const dir = join(REPOS_DIR, name);
  if (!existsSync(join(dir, '.git'))) continue;
  try {
    const rootHash = run(['rev-list', '--max-parents=0', 'HEAD'], dir).split('\n')[0].trim();
    if (!rootHash || seenRoots.has(rootHash)) continue; // cópias do mesmo repositório contam uma vez
    seenRoots.add(rootHash);
    if (!run(['log', '--all', `--author=${AUTHOR}`, '-1', '--format=%H'], dir).trim()) continue;
    for (const f of run(['ls-files'], dir).split('\n')) {
      const m = f.match(/\.([A-Za-z0-9]+)$/);
      const lang = m && EXT[m[1].toLowerCase()];
      if (lang) files[lang] = (files[lang] || 0) + 1;
    }
  } catch { /* repositório ilegível: ignora */ }
}

const total = Object.values(files).reduce((a, b) => a + b, 0) || 1;
const languages = Object.entries(files).sort((a, b) => b[1] - a[1])
  .map(([name, n]) => ({ name, pct: +((n / total) * 100).toFixed(1) }));
const d = new Date();
const updatedAt = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
writeFileSync(join(root, 'tools', 'languages.json'), JSON.stringify({ updatedAt,
  note: 'Gerado por tools/build-languages.mjs a partir dos repositórios locais. Só nomes de linguagem e porcentagens.', languages }, null, 1) + '\n');
console.log(languages);
