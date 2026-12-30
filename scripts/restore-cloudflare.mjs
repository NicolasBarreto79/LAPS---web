import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CMS_KV_KEY = 'laps:cms_snapshot';
const args = process.argv.slice(2);
const isRemote = args.includes('--remote');
const hasConfirm = args.includes('--confirm');
const fileFlagIdx = args.indexOf('--file');
const backupFile =
  fileFlagIdx >= 0 && args[fileFlagIdx + 1] ? path.resolve(args[fileFlagIdx + 1]) : null;

if (!backupFile || !fs.existsSync(backupFile)) {
  console.error('Uso: node scripts/restore-cloudflare.mjs --local|--remote [--confirm] --file <ruta-backup.json>');
  process.exit(1);
}

if (isRemote && !hasConfirm) {
  console.error('Abortado: restaurar en REMOTO requiere --remote --confirm.');
  process.exit(1);
}

const backup = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
if (!backup || typeof backup !== 'object' || !('cms' in backup) || !Array.isArray(backup.registrations)) {
  console.error('Archivo de backup inválido.');
  process.exit(1);
}

const expectedHash = backup.sha256;
if (typeof expectedHash === 'string' && expectedHash.length > 0) {
  const actualHash = crypto
    .createHash('sha256')
    .update(JSON.stringify({ cms: backup.cms, registrations: backup.registrations }))
    .digest('hex');
  if (actualHash !== expectedHash) {
    console.error(`Checksum inválido. Esperado: ${expectedHash}, calculado: ${actualHash}`);
    process.exit(1);
  }
}

function sqlStr(val) {
  return `'${String(val ?? '').replace(/'/g, "''")}'`;
}

const now = new Date().toISOString();
const sqlLines = ['-- Restauración idempotente L.A.P.S.'];
for (const reg of backup.registrations) {
  if (!reg || typeof reg.id !== 'string' || typeof reg.receiptCode !== 'string') continue;
  const amount = Number.isFinite(reg.amountArs) ? Math.round(reg.amountArs) : 0;
  sqlLines.push(
    `INSERT INTO registrations (id, receipt_code, championship_id, pilot_name, email, status, amount_ars, payload_json, created_at, updated_at) VALUES (${sqlStr(
      reg.id
    )}, ${sqlStr(reg.receiptCode)}, ${sqlStr(reg.championshipId || '')}, ${sqlStr(
      reg.pilotName || ''
    )}, ${sqlStr((reg.email || '').trim().toLowerCase())}, ${sqlStr(
      reg.status || 'pending_review'
    )}, ${amount}, ${sqlStr(JSON.stringify(reg))}, ${sqlStr(
      reg.createdAt || now
    )}, ${sqlStr(now)}) ON CONFLICT(id) DO UPDATE SET receipt_code=excluded.receipt_code, championship_id=excluded.championship_id, pilot_name=excluded.pilot_name, email=excluded.email, status=excluded.status, amount_ars=excluded.amount_ars, payload_json=excluded.payload_json, updated_at=excluded.updated_at;`
  );
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laps-restore-'));
const tmpCmsPath = path.join(tmpDir, 'cms.json');
const tmpSqlPath = path.join(tmpDir, 'restore.sql');
const wranglerBin = path.resolve(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const modeFlag = isRemote ? '--remote' : '--local';

try {
  if (backup.cms) {
    fs.writeFileSync(tmpCmsPath, JSON.stringify(backup.cms), 'utf8');
    execFileSync(
      process.execPath,
      [wranglerBin, 'kv', 'key', 'put', CMS_KV_KEY, '--binding=LAPS_KV', '--path', tmpCmsPath, modeFlag],
      { stdio: 'inherit' }
    );
  }

  if (sqlLines.length > 1) {
    fs.writeFileSync(tmpSqlPath, sqlLines.join('\n'), 'utf8');
    execFileSync(
      process.execPath,
      [wranglerBin, 'd1', 'execute', 'LAPS_DB', '--file', tmpSqlPath, modeFlag],
      { stdio: 'inherit' }
    );
  }

  console.log(
    `Restauración completada (${isRemote ? 'REMOTO' : 'LOCAL'}): ${backup.registrations.length} inscripciones.`
  );
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
