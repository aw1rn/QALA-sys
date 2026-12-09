// Автоматическая установка и запуск QALA.
//   node scripts/setup.mjs            — проверить окружение, поставить зависимости, создать .env, собрать dist/
//   node scripts/setup.mjs --run      — то же самое + запустить сервер и открыть браузер
//   node scripts/setup.mjs --after-install — вызывается из npm postinstall (без повторного npm install)
// Каждый шаг выполняется только когда нужен, поэтому повторный запуск быстрый.
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = new Set(process.argv.slice(2));
const RUN = args.has('--run');
const AFTER_INSTALL = args.has('--after-install');
const isWin = process.platform === 'win32';
// npm install, запущенный самим setup.mjs, не должен повторно собирать проект в postinstall.
if (AFTER_INSTALL && process.env.QALA_SKIP_POSTINSTALL) process.exit(0);
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const log = (msg) => console.log(`\x1b[36m[qala]\x1b[0m ${msg}`);
const fail = (msg) => {
  console.error(`\x1b[31m[qala] ${msg}\x1b[0m`);
  process.exit(1);
};

function run(cmd, cmdArgs) {
  const r = spawnSync(cmd, cmdArgs, { cwd: ROOT, stdio: 'inherit', shell: isWin });
  if (r.status !== 0) fail(`Команда завершилась с ошибкой: ${cmd} ${cmdArgs.join(' ')}`);
}

// Самое позднее время изменения среди файлов (рекурсивно).
function newestMtime(paths) {
  let newest = 0;
  const walk = (p) => {
    if (!existsSync(p)) return;
    const st = statSync(p);
    if (st.isDirectory()) {
      for (const name of readdirSync(p)) walk(join(p, name));
    } else if (st.mtimeMs > newest) newest = st.mtimeMs;
  };
  paths.forEach((p) => walk(join(ROOT, p)));
  return newest;
}
const mtime = (p) => (existsSync(join(ROOT, p)) ? statSync(join(ROOT, p)).mtimeMs : 0);

// 1. Node.js
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor < 20) fail(`Нужен Node.js 20+, установлен ${process.versions.node}. Скачайте: https://nodejs.org`);

// 2. Python 3.10+
function findPython() {
  const candidates = [process.env.PYTHON, isWin ? 'python' : 'python3', isWin ? 'py' : 'python', isWin ? 'python3' : null]
    .filter(Boolean);
  for (const cmd of candidates) {
    const extra = cmd === 'py' ? ['-3'] : [];
    const r = spawnSync(cmd, [...extra, '-c', 'import sys; print(sys.version_info[0]*100+sys.version_info[1])'], {
      encoding: 'utf8',
    });
    const v = Number((r.stdout || '').trim());
    if (r.status === 0 && v >= 310) return { cmd, extra };
  }
  return null;
}
const python = findPython();
if (!python && AFTER_INSTALL) console.warn('[qala] Внимание: не найден Python 3.10+ — он понадобится для запуска сервера.');
else if (!python) fail('Нужен Python 3.10+ (python3 / python / py). Скачайте: https://www.python.org/downloads/');

// 3. npm-зависимости — если нет node_modules или package*.json менялись после установки
if (!AFTER_INSTALL) {
  const stamp = 'node_modules/.package-lock.json';
  if (!existsSync(join(ROOT, stamp)) || Math.max(mtime('package.json'), mtime('package-lock.json')) > mtime(stamp)) {
    log('Устанавливаю зависимости (npm install)…');
    process.env.QALA_SKIP_POSTINSTALL = '1';
    run(npmCmd, ['install', '--no-audit', '--no-fund']);
  } else log('Зависимости уже установлены');
}

// 4. .env из шаблона
if (!existsSync(join(ROOT, '.env')) && existsSync(join(ROOT, '.env.example'))) {
  copyFileSync(join(ROOT, '.env.example'), join(ROOT, '.env'));
  log('Создан .env из .env.example');
}

// 5. Сборка интерфейса — если нет dist/ или исходники новее сборки
const sources = ['src', 'public', 'index.html', 'vite.config.ts', 'package.json', 'tsconfig.json'];
if (!existsSync(join(ROOT, 'dist/index.html')) || newestMtime(sources) > mtime('dist/index.html')) {
  log('Собираю интерфейс (vite build)…');
  run(npmCmd, ['run', 'build']);
} else log('Сборка dist/ актуальна');

if (!RUN) {
  log('Готово. Запуск: npm start');
  process.exit(0);
}

// 6. Запуск сервера + браузер
const port = process.env.PORT || '3000';
const url = `http://localhost:${port}`;
log(`Запускаю сервер: ${url}  (остановить — Ctrl+C)`);
const server = spawn(python.cmd, [...python.extra, 'python_app/server.py'], { cwd: ROOT, stdio: 'inherit' });
const stop = () => server.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
server.on('exit', (code) => process.exit(code ?? 0));

if (!process.env.QALA_NO_BROWSER && !process.env.CI) {
  // Ждём, пока сервер начнёт отвечать, затем открываем браузер.
  const started = Date.now();
  const tryOpen = async () => {
    try {
      await fetch(url);
      const opener = isWin ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
      spawn(opener[0], opener[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
    } catch {
      if (Date.now() - started < 20000) setTimeout(tryOpen, 500);
    }
  };
  setTimeout(tryOpen, 500);
}
