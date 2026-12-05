import { execSync } from 'node:child_process';

const ports = [4000, 5173];

function listeningPids() {
  if (process.platform === 'win32') {
    const output = execSync('netstat -ano -p tcp', { encoding: 'utf8' });
    const pids = new Set();
    for (const line of output.split(/\r?\n/)) {
      const match = line.match(/^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)\s*$/i);
      if (!match) continue;
      if (ports.includes(Number(match[1]))) pids.add(match[2]);
    }
    return [...pids];
  }

  const output = execSync(`lsof -ti tcp:${ports.join(',')}`, { encoding: 'utf8' });
  return [...new Set(output.split(/\s+/).filter(Boolean))];
}

let pids = [];
try {
  pids = listeningPids();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

if (!pids.length) {
  console.log('No había API ni consola escuchando.');
  process.exit(0);
}

for (const pid of pids) {
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore' });
    } else {
      process.kill(Number(pid), 'SIGTERM');
    }
    console.log(`Proceso ${pid} cerrado`);
  } catch {
    console.log(`El proceso ${pid} ya no estaba activo`);
  }
}
