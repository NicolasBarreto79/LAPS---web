import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { insertRegistrationAtomic } from '@/lib/server-store';
import type { Registration } from '@/types/laps';

const RegistrationPayloadSchema = z.object({
  id: z.string().trim().min(3).max(120),
  receiptCode: z.string().trim().min(4).max(80),
  championshipId: z.string().trim().min(1).max(160),
  championshipName: z.string().trim().min(1).max(200),
  pilotName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  whatsapp: z.string().trim().min(5).max(40),
  simulator: z.enum(['rFactor', 'Automobilista']),
  raceClass: z.enum(['C1', 'C2', 'Automobilista', 'C1+C2']),
  carModel: z.string().trim().max(120).optional().default(''),
  carNumber: z.number().int().min(0).max(999).optional().default(0),
  skinChoice: z.enum(['league_extra', 'custom_skin']).optional(),
  templatesEmailSent: z.boolean().optional(),
  amountArs: z.number().finite().min(0).max(10_000_000),
  paymentMethod: z.literal('transfer').optional().default('transfer'),
  transferReference: z.string().trim().max(120).optional().default(''),
  receiptUrl: z.string().max(400_000).nullable().optional().default(null),
  receiptFileName: z.string().max(200).optional(),
  createdAt: z.string().max(64).optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'JSON inválido.' }, { status: 400 });
  }

  const parsed = RegistrationPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'Datos de inscripción inválidos.' },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const sanitized: Registration = {
    id: input.id,
    receiptCode: input.receiptCode,
    championshipId: input.championshipId,
    championshipName: input.championshipName,
    pilotName: input.pilotName,
    email: input.email.toLowerCase(),
    whatsapp: input.whatsapp,
    simulator: input.simulator,
    raceClass: input.raceClass,
    carModel: input.carModel,
    carNumber: input.carNumber,
    skinChoice: input.skinChoice,
    templatesEmailSent: false,
    amountArs: Math.round(input.amountArs),
    paymentMethod: 'transfer',
    transferReference: input.transferReference,
    receiptUrl: input.receiptUrl,
    receiptFileName: input.receiptFileName,
    // Siempre forzar estado inicial en servidor para evitar auto-aprobación
    status: 'pending_review',
    adminNotes: '',
    createdAt: input.createdAt || new Date().toISOString(),
  };

  try {
    await insertRegistrationAtomic(sanitized);
    return NextResponse.json({ ok: true, id: sanitized.id });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'No se pudo guardar la inscripción en el servidor.' },
      { status: 500 }
    );
  }
}
