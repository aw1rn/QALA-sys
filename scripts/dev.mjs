// Режим разработки: Python API (порт 3000) + Vite (порт 5173, проксирует /api).
import { spawn } from 'node:child_process';

const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const procs = [
  spawn(python, ['python_app/server.py'], { stdio: 'inherit', env: { ...process.env, PORT: process.env.QALA_API_PORT || '3000' } }),
  spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['vite'], { stdio: 'inherit', shell: process.platform === 'win32' }),
];
const stop = () => procs.forEach((p) => p.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
procs.forEach((p) => p.on('exit', (code) => { if (code) { stop(); process.exit(code); } }));
