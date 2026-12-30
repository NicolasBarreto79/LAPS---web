import type { LapsStoreSnapshot, Registration } from '@/types/laps';
import { getSafeCloudflareEnv } from './cloudflare-context';
import type {
  CloudflareD1Database,
  CloudflareKVNamespace,
} from '@/types/cloudflare-env';

export const CMS_KV_KEY = 'laps:cms_snapshot';
const MAX_CMS_BACKUPS = 10;

interface ReadStoreOptions {
  includeRegistrations?: boolean;
}

interface CloudflareStorageBindings {
  kv?: CloudflareKVNamespace;
  db?: CloudflareD1Database;
}

async function getCloudflareStorage(): Promise<CloudflareStorageBindings | null> {
  const env = await getSafeCloudflareEnv();
  if (!env) return null;
  if (!env.LAPS_KV && !env.LAPS_DB) return null;
  return { kv: env.LAPS_KV, db: env.LAPS_DB };
}

async function getLocalPaths() {
  const path = await import('node:path');
  const dir = path.join(process.cwd(), '.laps-data');
  const file = path.join(dir, 'store.json');
  return { dir, file };
}

async function readLocalStoreFile(): Promise<Partial<LapsStoreSnapshot> | null> {
  try {
    const fs = await import('node:fs/promises');
    const { file } = await getLocalPaths();
    const raw = await fs.readFile(file, 'utf8');
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Partial<LapsStoreSnapshot>;
  } catch {
    return null;
  }
}

async function writeLocalStoreFile(snapshot: LapsStoreSnapshot): Promise<void> {
  const fs = await import('node:fs/promises');
  const { dir, file } = await getLocalPaths();
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(file, JSON.stringify(snapshot), 'utf8');
}

async function deleteLocalStoreFile(): Promise<void> {
  try {
    const fs = await import('node:fs/promises');
    const { file } = await getLocalPaths();
    await fs.unlink(file);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') throw err;
  }
}

function stripRegistrations(
  snapshot: Partial<LapsStoreSnapshot>
): Omit<Partial<LapsStoreSnapshot>, 'registrations'> {
  const copy = { ...snapshot };
  delete copy.registrations;
  return copy;
}

async function readD1Registrations(db: CloudflareD1Database): Promise<Registration[]> {
  try {
    const { results } = await db
      .prepare('SELECT payload_json FROM registrations ORDER BY created_at DESC')
      .all<{ payload_json: string }>();
    if (!Array.isArray(results)) return [];
    const items: Registration[] = [];
    for (const row of results) {
      if (!row?.payload_json) continue;
      try {
        const parsed = JSON.parse(row.payload_json) as Registration;
        if (parsed && typeof parsed.id === 'string') {
          items.push(parsed);
        }
      } catch {
        // Omitir fila corrupta individual sin romper el listado
      }
    }
    return items;
  } catch {
    return [];
  }
}

async function syncD1Registrations(
  db: CloudflareD1Database,
  registrations: Registration[]
): Promise<void> {
  const now = new Date().toISOString();
  const safeList = registrations.filter(
    (r) => r && typeof r.id === 'string' && typeof r.receiptCode === 'string'
  );

  const statements = safeList.map((reg) =>
    db
      .prepare(
        `INSERT INTO registrations (
          id, receipt_code, championship_id, pilot_name, email, status, amount_ars, payload_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          receipt_code = excluded.receipt_code,
          championship_id = excluded.championship_id,
          pilot_name = excluded.pilot_name,
          email = excluded.email,
          status = excluded.status,
          amount_ars = excluded.amount_ars,
          payload_json = excluded.payload_json,
          updated_at = excluded.updated_at`
      )
      .bind(
        reg.id,
        reg.receiptCode,
        reg.championshipId || '',
        reg.pilotName || '',
        (reg.email || '').trim().toLowerCase(),
        reg.status || 'pending_review',
        Number.isFinite(reg.amountArs) ? Math.round(reg.amountArs) : 0,
        JSON.stringify(reg),
        reg.createdAt || now,
        now
      )
  );

  if (safeList.length === 0) {
    statements.push(db.prepare('DELETE FROM registrations'));
  } else {
    const placeholders = safeList.map(() => '?').join(', ');
    statements.push(
      db
        .prepare(`DELETE FROM registrations WHERE id NOT IN (${placeholders})`)
        .bind(...safeList.map((r) => r.id))
    );
  }

  await db.batch(statements);
}

async function saveD1CmsBackup(
  db: CloudflareD1Database,
  label: string,
  payload: unknown
): Promise<void> {
  try {
    await db
      .prepare(
        'INSERT INTO cms_backups (label, snapshot_json, created_at) VALUES (?, ?, ?)'
      )
      .bind(label, JSON.stringify(payload), new Date().toISOString())
      .run();

    // Conservar solo los últimos MAX_CMS_BACKUPS respaldos para cuidar la cuota Free
    await db
      .prepare(
        `DELETE FROM cms_backups
         WHERE id NOT IN (
           SELECT id FROM cms_backups ORDER BY id DESC LIMIT ?
         )`
      )
      .bind(MAX_CMS_BACKUPS)
      .run();
  } catch {
    // No bloquear operaciones si falla la rotación del respaldo interno
  }
}

export async function getStoreBackendName(): Promise<'cloudflare-kv-d1' | 'local-fs'> {
  const cf = await getCloudflareStorage();
  return cf ? 'cloudflare-kv-d1' : 'local-fs';
}

export async function readServerStore(
  options: ReadStoreOptions = {}
): Promise<Partial<LapsStoreSnapshot> | null> {
  const includeRegistrations = options.includeRegistrations === true;
  const cf = await getCloudflareStorage();

  if (cf) {
    let cmsData: Partial<LapsStoreSnapshot> | null = null;
    if (cf.kv) {
      const raw = await cf.kv.get(CMS_KV_KEY, 'text');
      if (raw && raw.trim()) {
        try {
          const parsed = JSON.parse(raw) as unknown;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            cmsData = stripRegistrations(parsed as Partial<LapsStoreSnapshot>);
          }
        } catch {
          cmsData = null;
        }
      }
    }

    const registrations =
      includeRegistrations && cf.db ? await readD1Registrations(cf.db) : [];

    if (!cmsData && registrations.length === 0) {
      return null;
    }

    return {
      ...(cmsData ?? {}),
      registrations,
    };
  }

  const local = await readLocalStoreFile();
  if (!local) return null;

  if (!includeRegistrations) {
    return {
      ...stripRegistrations(local),
      registrations: [],
    };
  }

  return local;
}

export async function writeServerStore(snapshot: LapsStoreSnapshot): Promise<void> {
  const cf = await getCloudflareStorage();

  if (cf) {
    const cmsOnly = stripRegistrations(snapshot);
    const tasks: Promise<unknown>[] = [];

    if (cf.kv) {
      tasks.push(cf.kv.put(CMS_KV_KEY, JSON.stringify(cmsOnly)));
    }
    if (cf.db && Array.isArray(snapshot.registrations)) {
      tasks.push(syncD1Registrations(cf.db, snapshot.registrations));
    }

    await Promise.all(tasks);
    return;
  }

  await writeLocalStoreFile(snapshot);
}

export async function insertRegistrationAtomic(
  registration: Registration
): Promise<{ inserted: boolean }> {
  const cf = await getCloudflareStorage();

  if (cf?.db) {
    const now = new Date().toISOString();
    const res = await cf.db
      .prepare(
        `INSERT OR IGNORE INTO registrations (
          id, receipt_code, championship_id, pilot_name, email, status, amount_ars, payload_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        registration.id,
        registration.receiptCode,
        registration.championshipId,
        registration.pilotName,
        registration.email.trim().toLowerCase(),
        registration.status,
        Number.isFinite(registration.amountArs) ? Math.round(registration.amountArs) : 0,
        JSON.stringify(registration),
        registration.createdAt || now,
        now
      )
      .run();

    return { inserted: (res.meta?.changes ?? 0) > 0 };
  }

  const existing = await readLocalStoreFile();
  const base = (existing && typeof existing === 'object' ? { ...existing } : {}) as LapsStoreSnapshot;
  const currentRegs = Array.isArray(base.registrations) ? base.registrations : [];
  if (currentRegs.some((r) => r.id === registration.id || r.receiptCode === registration.receiptCode)) {
    return { inserted: false };
  }
  base.registrations = [registration, ...currentRegs];
  await writeLocalStoreFile(base);
  return { inserted: true };
}

export async function findRegistrationByReceiptCode(
  receiptCode: string
): Promise<Registration | null> {
  const clean = receiptCode.trim();
  if (!clean) return null;

  const cf = await getCloudflareStorage();
  if (cf?.db) {
    const row = await cf.db
      .prepare('SELECT payload_json FROM registrations WHERE receipt_code = ? LIMIT 1')
      .bind(clean)
      .first<{ payload_json: string }>();
    if (!row?.payload_json) return null;
    try {
      return JSON.parse(row.payload_json) as Registration;
    } catch {
      return null;
    }
  }

  const local = await readLocalStoreFile();
  const list = Array.isArray(local?.registrations) ? local.registrations : [];
  return list.find((r) => r.receiptCode === clean) ?? null;
}

export async function clearServerStore(): Promise<void> {
  const cf = await getCloudflareStorage();

  if (cf) {
    if (cf.kv) {
      const currentCms = await cf.kv.get(CMS_KV_KEY, 'text');
      const currentRegs = cf.db ? await readD1Registrations(cf.db) : [];
      if (currentCms || currentRegs.length > 0) {
        const backupPayload = {
          createdAt: new Date().toISOString(),
          cms: currentCms ? JSON.parse(currentCms) : null,
          registrations: currentRegs,
        };
        const serialized = JSON.stringify(backupPayload);
        // Guardar siempre en KV (soporta hasta 25 MB; D1 limita sentencias SQL a 100 KB)
        await cf.kv.put('laps:backup:pre_clear', serialized);
        if (cf.db && serialized.length <= 80_000) {
          await saveD1CmsBackup(cf.db, 'pre-clear-auto-backup', backupPayload);
        }
      }
      await cf.kv.delete(CMS_KV_KEY);
    }
    if (cf.db) {
      await cf.db.prepare('DELETE FROM registrations').run();
    }
    return;
  }

  await deleteLocalStoreFile();
}
