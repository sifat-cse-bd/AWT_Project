import 'dotenv/config';
import { createWriteStream, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join } from 'node:path';

const dbName = process.env.DB_NAME ?? 'chemflow';
const dbUser = process.env.DB_USERNAME ?? 'chemflow';
const backupDirectory = process.env.BACKUP_DIRECTORY ?? 'backups';
mkdirSync(backupDirectory, { recursive: true });
const stamp = new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-');
const path = join(backupDirectory, `chemflow-${stamp}.sql`);
const output = createWriteStream(path, { flags: 'wx' });
const child = spawn('docker', ['compose', 'exec', '-T', 'db', 'pg_dump', '-U', dbUser, '--no-owner', '--no-privileges', dbName], { stdio: ['ignore', 'pipe', 'inherit'] });
child.stdout.pipe(output);
child.on('error', (error) => { output.destroy(); console.error(error.message); process.exitCode = 1; });
child.on('close', (code) => {
  output.end();
  if (code !== 0) { console.error(`pg_dump failed with exit code ${code}.`); process.exitCode = 1; return; }
  console.log(`Backup written to ${path}`);
});
