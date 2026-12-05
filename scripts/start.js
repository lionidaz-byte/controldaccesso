import { spawn } from 'node:child_process';

const child = spawn('npm', ['run', 'start', '-w', '@vigia/api'], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, NODE_ENV: 'production' }
});

child.on('exit', (code) => process.exit(code ?? 0));
