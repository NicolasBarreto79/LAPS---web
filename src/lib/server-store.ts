import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { LapsStoreSnapshot } from '@/types/laps';

const STORE_DIR = path.join(process.cwd(), '.laps-data');
const STORE_FILE = path.join(STORE_DIR, 'store.json');

export async function readServerStore(): Promise<Partial<LapsStoreSnapshot> | null> {
  try {
    const raw = await readFile(STORE_FILE, 'utf8');
    if (!raw.trim()) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Partial<LapsStoreSnapshot>;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') return null;
    return null;
  }
}

export async function writeServerStore(snapshot: LapsStoreSnapshot): Promise<void> {
  await mkdir(STORE_DIR, { recursive: true });
  await writeFile(STORE_FILE, JSON.stringify(snapshot), 'utf8');
}

export async function clearServerStore(): Promise<void> {
  try {
    await unlink(STORE_FILE);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code !== 'ENOENT') throw err;
  }
}
