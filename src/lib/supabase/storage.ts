import { createSupabaseBrowserClient, isSupabaseConfigured } from './client';

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function uploadTransferReceipt(
  file: File,
  receiptCode: string
): Promise<{ receiptUrl: string | null; receiptFileName: string; error?: string }> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return {
      receiptUrl: null,
      receiptFileName: file.name,
      error: 'Formato no permitido. Subí PNG, JPG, WEBP o PDF.',
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      receiptUrl: null,
      receiptFileName: file.name,
      error: 'El archivo supera el límite máximo de 5 MB.',
    };
  }

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
      const path = `${receiptCode}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from('comprobantes')
        .upload(path, file, { cacheControl: '3600', upsert: false });

      if (error) {
        return {
          receiptUrl: null,
          receiptFileName: file.name,
          error: `No se pudo subir el comprobante: ${error.message}`,
        };
      }

      return {
        receiptUrl: path,
        receiptFileName: file.name,
      };
    }
  }

  // Fallback local/demo: guardar referencia segura (preview para imagenes livianas)
  if (file.type.startsWith('image/') && file.size <= 350 * 1024) {
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
    return { receiptUrl: dataUrl, receiptFileName: file.name };
  }

  return {
    receiptUrl: null,
    receiptFileName: file.name,
  };
}
