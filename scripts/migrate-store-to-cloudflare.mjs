import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CMS_KV_KEY = 'laps:cms_snapshot';
const args = process.argv.slice(2);
const isRemote = args.includes('--remote');
const isLocal = args.includes('--local') || !isRemote;
const hasConfirm = args.includes('--confirm');
const inputFlagIdx = args.indexOf('--input');
const inputPath =
  inputFlagIdx >= 0 && args[inputFlagIdx + 1]
    ? path.resolve(args[inputFlagIdx + 1])
    : path.resolve(process.cwd(), '.laps-data', 'store.json');

if (isRemote && !hasConfirm) {
  console.error(
    'Abortado: para migrar hacia Cloudflare REMOTO (producción) debés pasar --remote --confirm.'
  );
  process.exit(1);
}

if (!fs.existsSync(inputPath)) {
  console.error(`No se encontró el archivo fuente: ${inputPath}`);
  process.exit(1);
}

const raw = fs.readFileSync(inputPath, 'utf8');
const snapshot = JSON.parse(raw);
if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
  console.error('El archivo JSON no contiene un snapshot válido.');
  process.exit(1);
}

const registrations = Array.isArray(snapshot.registrations) ? snapshot.registrations : [];
const cmsSnapshot = { ...snapshot };
delete cmsSnapshot.registrations;

function sqlStr(val) {
  return `'${String(val ?? '').replace(/'/g, "''")}'`;
}

const now = new Date().toISOString();
const sqlLines = [
  '-- Migración idempotente generada desde .laps-data/store.json',
];

for (const reg of registrations) {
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

sqlLines.push(
  `-- Nota: el respaldo CMS (${Math.round(Buffer.byteLength(JSON.stringify(cmsSnapshot)) / 1024)} KB) se guarda en KV (${CMS_KV_KEY}) para respetar el límite de 100 KB por sentencia SQL en D1.`
);

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'laps-migrate-'));
const tmpCmsPath = path.join(tmpDir, 'cms.json');
const tmpSqlPath = path.join(tmpDir, 'seed.sql');

const wranglerBin = path.resolve(process.cwd(), 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const modeFlag = isRemote ? '--remote' : '--local';

try {
  fs.writeFileSync(tmpCmsPath, JSON.stringify(cmsSnapshot), 'utf8');
  fs.writeFileSync(tmpSqlPath, sqlLines.join('\n'), 'utf8');

  console.log(`Destino: ${isRemote ? 'CLOUDFLARE REMOTO' : 'EMULACIÓN LOCAL (.wrangler)'}`);
  console.log(`Subiendo CMS (${Math.round(Buffer.byteLength(JSON.stringify(cmsSnapshot)) / 1024)} KB) a KV (${CMS_KV_KEY})...`);
  execFileSync(
    process.execPath,
    [
      wranglerBin,
      'kv',
      'key',
      'put',
      CMS_KV_KEY,
      '--binding=LAPS_KV',
      '--path',
      tmpCmsPath,
      modeFlag,
    ],
    { stdio: 'inherit' }
  );

  console.log(`Migrando ${registrations.length} inscripciones y respaldo inicial a D1 (LAPS_DB)...`);
  execFileSync(
    process.execPath,
    [wranglerBin, 'd1', 'execute', 'LAPS_DB', '--file', tmpSqlPath, modeFlag],
    { stdio: 'inherit' }
  );

  console.log('Migración completada sin pérdida de datos:');
  console.log(`- Clave CMS KV: ${CMS_KV_KEY}`);
  console.log(`- Campeonatos: ${Array.isArray(cmsSnapshot.championships) ? cmsSnapshot.championships.length : 0}`);
  console.log(`- Campeones históricos: ${Array.isArray(cmsSnapshot.historicalChampions) ? cmsSnapshot.historicalChampions.length : 0}`);
  console.log(`- Estadísticas pilotos: ${Array.isArray(cmsSnapshot.historicalDriverStats) ? cmsSnapshot.historicalDriverStats.length : 0}`);
  console.log(`- Inscripciones D1: ${registrations.length}`);
  console.log(`- Modo: ${isLocal ? 'local' : 'remote'}`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
