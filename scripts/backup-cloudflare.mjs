import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const CMS_KV_KEY = 'laps:cms_snapshot';
const args = process.argv.slice(2);
const isRemote = args.includes('--remote');
const modeFlag = isRemote ? '--remote' : '--local';
const wranglerBin = path.resolve(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js');

const backupsDir = path.resolve(process.cwd(), 'backups');
fs.mkdirSync(backupsDir, { recursive: true });

console.log(`Exportando backup desde ${isRemote ? 'CLOUDFLARE REMOTO' : 'EMULACIÓN LOCAL'}...`);

let cmsSnapshot = null;
try {
  const cmsRaw = execFileSync(
    process.execPath,
    [wranglerBin, 'kv', 'key', 'get', CMS_KV_KEY, '--binding=LAPS_KV', '--text', modeFlag],
    { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 }
  );
  if (cmsRaw && cmsRaw.trim()) {
    cmsSnapshot = JSON.parse(cmsRaw);
  }
} catch {
  console.warn('Aviso: la clave CMS no existe aún en KV; se exportará como null.');
}

let registrations = [];
const d1Out = execFileSync(
  process.execPath,
  [
    wranglerBin,
    'd1',
    'execute',
    'LAPS_DB',
    '--command',
    'SELECT payload_json FROM registrations ORDER BY created_at DESC',
    '--json',
    modeFlag,
  ],
  { encoding: 'utf8', maxBuffer: 25 * 1024 * 1024 }
);

const parsedD1 = JSON.parse(d1Out);
const rows = parsedD1?.[0]?.results ?? [];
registrations = rows
  .map((row) => {
    try {
      return JSON.parse(row.payload_json);
    } catch {
      return null;
    }
  })
  .filter(Boolean);

const createdAt = new Date().toISOString();
const stamp = createdAt.replace(/[:.]/g, '-');
const dataPayload = {
  cms: cmsSnapshot,
  registrations,
};
const serializedData = JSON.stringify(dataPayload);
const sha256 = crypto.createHash('sha256').update(serializedData).digest('hex');

const backup = {
  version: 1,
  source: isRemote ? 'cloudflare-remote' : 'cloudflare-local',
  createdAt,
  sha256,
  counts: {
    championships: Array.isArray(cmsSnapshot?.championships) ? cmsSnapshot.championships.length : 0,
    historicalChampions: Array.isArray(cmsSnapshot?.historicalChampions)
      ? cmsSnapshot.historicalChampions.length
      : 0,
    historicalDriverStats: Array.isArray(cmsSnapshot?.historicalDriverStats)
      ? cmsSnapshot.historicalDriverStats.length
      : 0,
    registrations: registrations.length,
  },
  ...dataPayload,
};

const outFile = path.join(backupsDir, `laps-backup-${isRemote ? 'remote' : 'local'}-${stamp}.json`);
fs.writeFileSync(outFile, JSON.stringify(backup, null, 2), 'utf8');

console.log(`Backup guardado: ${outFile}`);
console.log(`SHA-256: ${sha256}`);
console.log(`Conteos:`, backup.counts);
