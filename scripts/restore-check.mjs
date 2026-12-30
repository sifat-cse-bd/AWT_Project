import 'dotenv/config';
import { createReadStream } from 'node:fs';
import { spawn } from 'node:child_process';

const backupPath = process.argv[2];
if (!backupPath) throw new Error('Usage: node scripts/restore-check.mjs <backup.sql>');
const dbUser = process.env.DB_USERNAME ?? 'chemflow';
const restoreDb = `chemflow_restore_${Date.now()}`;

function run(args, stdio = 'inherit') {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', ['compose', 'exec', '-T', 'db', ...args], { stdio });
    child.once('error', reject);
    child.once('close', (code) => code === 0 ? resolve() : reject(new Error(`docker compose exec exited ${code}`)));
    return child;
  });
}

await run(['createdb', '-U', dbUser, restoreDb]);
await new Promise((resolve, reject) => {
  const child = spawn('docker', ['compose', 'exec', '-T', 'db', 'psql', '-v', 'ON_ERROR_STOP=1', '-U', dbUser, '-d', restoreDb], { stdio: ['pipe', 'inherit', 'inherit'] });
  child.once('error', reject);
  child.once('close', (code) => code === 0 ? resolve() : reject(new Error(`restore exited ${code}`)));
  createReadStream(backupPath).pipe(child.stdin);
});
console.log(`Backup restored into ${restoreDb}. Inspect it before removing it.`);
