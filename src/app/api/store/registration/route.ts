import { NextResponse, type NextRequest } from 'next/server';
import { getSeedSnapshot } from '@/lib/repository';
import { readServerStore, writeServerStore } from '@/lib/server-store';
import type { LapsStoreSnapshot, Registration } from '@/types/laps';

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'JSON inválido.' }, { status: 400 });
  }

  const reg = body as Partial<Registration>;
  if (
    !reg ||
    typeof reg !== 'object' ||
    typeof reg.id !== 'string' ||
    typeof reg.receiptCode !== 'string' ||
    typeof reg.pilotName !== 'string'
  ) {
    return NextResponse.json({ ok: false, error: 'Inscripción inválida.' }, { status: 400 });
  }

  const existing = await readServerStore();
  const base = (existing && typeof existing === 'object'
    ? { ...getSeedSnapshot(), ...existing }
    : getSeedSnapshot()) as LapsStoreSnapshot;

  const currentRegs = Array.isArray(base.registrations) ? base.registrations : [];
  if (!currentRegs.some((r) => r.id === reg.id)) {
    base.registrations = [reg as Registration, ...currentRegs];
  }

  await writeServerStore(base);
  return NextResponse.json({ ok: true });
}
