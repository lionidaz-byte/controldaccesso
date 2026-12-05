import { spawn } from 'node:child_process';

const workspaces = ['@vigia/api', '@vigia/web'];

const children = workspaces.map((name) => {
  const child = spawn('npm', ['run', 'dev', '-w', name], {
    stdio: 'inherit',
    shell: true,
    env: process.env
  });

  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.log(`[${name}] terminó con código ${code}`);
    }
  });

  return child;
});

function shutdown() {
  for (const child of children) {
    if (!child.pid) continue;
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { shell: true, stdio: 'ignore' });
    } else {
      child.kill('SIGTERM');
    }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
