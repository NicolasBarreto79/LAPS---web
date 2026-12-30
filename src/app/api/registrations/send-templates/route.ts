import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { DEFAULT_SITE_CONTENT } from '@/config/league';
import { getEnvValue, getSafeCloudflareEnv } from '@/lib/cloudflare-context';
import {
  findRegistrationByReceiptCode,
  readServerStore,
} from '@/lib/server-store';

const SendTemplatesSchema = z.object({
  email: z.string().trim().email().max(180),
  receiptCode: z.string().trim().min(4).max(80),
  pilotName: z.string().trim().max(120).optional(),
  simulator: z.enum(['rFactor', 'Automobilista']).optional(),
  raceClass: z.string().trim().max(40).optional(),
  championshipName: z.string().trim().max(200).optional(),
});

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { sent: false, mode: 'error', message: 'Solicitud inválida.' },
      { status: 400 }
    );
  }

  const parsed = SendTemplatesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { sent: false, mode: 'error', message: 'Datos de correo inválidos.' },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  const receiptCode = parsed.data.receiptCode;

  // Verificar que exista una inscripción real con ese código y correo (evita uso como relay abierto)
  const existingReg = await findRegistrationByReceiptCode(receiptCode);
  if (!existingReg || existingReg.email.trim().toLowerCase() !== email) {
    return NextResponse.json(
      {
        sent: false,
        mode: 'error',
        message: 'No se encontró una inscripción válida para enviar templates.',
      },
      { status: 403 }
    );
  }

  // Derivar templateUrl únicamente desde configuración del servidor (nunca desde el body del cliente)
  const store = await readServerStore({ includeRegistrations: false }).catch(() => null);
  const effectiveSim = existingReg.simulator;
  const templateUrl =
    effectiveSim === 'Automobilista'
      ? store?.siteContent?.skinTemplatesAmsUrl?.trim() ||
        DEFAULT_SITE_CONTENT.skinTemplatesAmsUrl
      : store?.siteContent?.skinTemplatesRfactorUrl?.trim() ||
        DEFAULT_SITE_CONTENT.skinTemplatesRfactorUrl;

  const pilotName = existingReg.pilotName || parsed.data.pilotName || 'Piloto';
  const raceClass = existingReg.raceClass || parsed.data.raceClass || '';
  const championshipName =
    existingReg.championshipName || parsed.data.championshipName || 'Campeonato L.A.P.S.';

  const cfEnv = await getSafeCloudflareEnv();
  const resendApiKey = getEnvValue(cfEnv, 'RESEND_API_KEY')?.trim();
  const fromEmail =
    getEnvValue(cfEnv, 'LAPS_FROM_EMAIL')?.trim() || 'L.A.P.S. <onboarding@resend.dev>';

  if (!resendApiKey) {
    return NextResponse.json({
      sent: false,
      mode: 'local_fallback',
      templateUrl,
      message:
        'Envío automático de email pendiente de configurar RESEND_API_KEY en el servidor. Podés descargar los templates directamente abajo o pedirlos por WhatsApp.',
    });
  }

  const downloadSection = templateUrl
    ? `<p style="margin:20px 0;">
         <a href="${escapeHtml(templateUrl)}" style="display:inline-block;background:#0c2348;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;">
           Descargar templates de pintura
         </a>
       </p>
       <p style="font-size:12px;color:#64748b;">Si el botón no abre, copiá este enlace:<br/>${escapeHtml(templateUrl)}</p>`
    : `<p style="margin:16px 0;color:#334155;">Todavía no hay un link público cargado para esta plataforma. Respondé por WhatsApp con tu código <strong>${escapeHtml(receiptCode)}</strong> y te enviamos los templates de pintura.</p>`;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;background:#f8fafc;border-radius:16px;border:1px solid #e2e8f0;">
      <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#1d4ed8;">L.A.P.S. · Skin Personalizado</p>
      <h1 style="margin:8px 0 12px;font-size:22px;color:#0c2348;">¡Hola ${escapeHtml(pilotName)}!</h1>
      <p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:#334155;">
        Recibimos tu solicitud de inscripción para <strong>${escapeHtml(championshipName)}</strong>
        (${escapeHtml(effectiveSim)} · ${escapeHtml(raceClass)}).
      </p>
      <p style="margin:0 0 16px;font-size:13px;color:#475569;">
        Código de inscripción: <strong style="color:#0c2348;">${escapeHtml(receiptCode)}</strong>
      </p>
      <p style="margin:0;font-size:14px;line-height:1.5;color:#334155;">
        Como elegiste <strong>Skin personalizado</strong>, acá tenés la información para realizar tu diseño de pintura:
      </p>
      ${downloadSection}
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>
      <p style="margin:0;font-size:12px;color:#64748b;">
        Liga Argentina de Pilotos de Simuladores · Competencia 100% individual por piloto.
      </p>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: `Templates de pintura L.A.P.S. — ${receiptCode}`,
        html,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      return NextResponse.json({
        sent: false,
        mode: 'email_error',
        templateUrl,
        message: `No se pudo enviar el correo (${res.status})${text ? `: ${text.slice(0, 120)}` : ''}.`,
      });
    }

    return NextResponse.json({
      sent: true,
      mode: 'email',
      templateUrl,
      message: `Enviamos los templates de pintura a ${email}.`,
    });
  } catch {
    return NextResponse.json({
      sent: false,
      mode: 'email_error',
      templateUrl,
      message: 'Error de conexión al enviar el correo con templates.',
    });
  }
}
