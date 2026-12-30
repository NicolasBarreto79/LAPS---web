export type LiveTimingTransport = 'cloudflare-socket' | 'fetch';

export interface LiveTimingFetchOptions {
  accept: string;
  timeoutMs: number;
  maxBytes?: number;
}

export interface LiveTimingFetchResult {
  ok: boolean;
  status: number;
  body: string;
  transport: LiveTimingTransport;
}

const DEFAULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

function isIpLiteral(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return true;
  if (clean.includes(':')) return true;
  return false;
}

function needsRawSocket(parsed: URL): boolean {
  const defaultPort = parsed.protocol === 'https:' ? 443 : 80;
  const effectivePort = parsed.port ? Number(parsed.port) : defaultPort;
  return isIpLiteral(parsed.hostname) || effectivePort !== defaultPort;
}

function concatBytes(chunks: Uint8Array[], totalLength: number): Uint8Array {
  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function decodeChunkedBody(bytes: Uint8Array): Uint8Array {
  const decoder = new TextDecoder('ascii');
  const outChunks: Uint8Array[] = [];
  let total = 0;
  let pos = 0;

  while (pos < bytes.length) {
    let lineEnd = -1;
    for (let i = pos; i + 1 < bytes.length; i += 1) {
      if (bytes[i] === 13 && bytes[i + 1] === 10) {
        lineEnd = i;
        break;
      }
    }
    if (lineEnd === -1) break;

    const sizeLine = decoder.decode(bytes.subarray(pos, lineEnd)).split(';')[0].trim();
    const chunkSize = parseInt(sizeLine, 16);
    if (!Number.isFinite(chunkSize) || chunkSize < 0) break;
    if (chunkSize === 0) break;

    const dataStart = lineEnd + 2;
    const dataEnd = Math.min(dataStart + chunkSize, bytes.length);
    const slice = bytes.subarray(dataStart, dataEnd);
    outChunks.push(slice);
    total += slice.byteLength;
    pos = dataEnd + 2; // skip trailing CRLF
  }

  return concatBytes(outChunks, total);
}

function findHeaderEnd(bytes: Uint8Array): { index: number; sepLen: number } | null {
  for (let i = 0; i + 3 < bytes.length; i += 1) {
    if (
      bytes[i] === 13 &&
      bytes[i + 1] === 10 &&
      bytes[i + 2] === 13 &&
      bytes[i + 3] === 10
    ) {
      return { index: i, sepLen: 4 };
    }
  }
  for (let i = 0; i + 1 < bytes.length; i += 1) {
    if (bytes[i] === 10 && bytes[i + 1] === 10) {
      return { index: i, sepLen: 2 };
    }
  }
  return null;
}

function parseHttpResponse(raw: Uint8Array): { status: number; body: string } {
  const headerInfo = findHeaderEnd(raw);
  if (!headerInfo) {
    throw new Error('Respuesta HTTP incompleta desde servidor Live Timing.');
  }

  const headerText = new TextDecoder('latin1').decode(raw.subarray(0, headerInfo.index));
  const lines = headerText.split(/\r?\n/);
  const statusLine = lines[0] ?? '';
  const statusMatch = /^HTTP\/\d+\.\d+\s+(\d{3})/i.exec(statusLine);
  const status = statusMatch ? Number(statusMatch[1]) : 0;

  let isChunked = false;
  let contentLength: number | null = null;
  let charset = 'utf-8';

  for (let i = 1; i < lines.length; i += 1) {
    const colon = lines[i].indexOf(':');
    if (colon === -1) continue;
    const key = lines[i].slice(0, colon).trim().toLowerCase();
    const val = lines[i].slice(colon + 1).trim();
    if (key === 'transfer-encoding' && val.toLowerCase().includes('chunked')) {
      isChunked = true;
    } else if (key === 'content-length') {
      const parsed = Number(val);
      if (Number.isFinite(parsed) && parsed >= 0) contentLength = parsed;
    } else if (key === 'content-type') {
      const csMatch = /charset=([^\s;]+)/i.exec(val);
      if (csMatch) charset = csMatch[1].replace(/["']/g, '').toLowerCase();
    }
  }

  const rawBody = raw.subarray(headerInfo.index + headerInfo.sepLen);
  let bodyBytes: Uint8Array;
  if (isChunked) {
    bodyBytes = decodeChunkedBody(rawBody);
  } else if (contentLength !== null) {
    bodyBytes = rawBody.subarray(0, Math.min(contentLength, rawBody.byteLength));
  } else {
    bodyBytes = rawBody;
  }

  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(charset);
  } catch {
    decoder = new TextDecoder('utf-8');
  }

  return { status, body: decoder.decode(bodyBytes) };
}

async function fetchViaCloudflareSocket(
  parsed: URL,
  opts: LiveTimingFetchOptions
): Promise<LiveTimingFetchResult> {
  const { connect } = await import('cloudflare:sockets');
  const maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '');
  const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
  const isHttps = parsed.protocol === 'https:';
  const targetPath = `${parsed.pathname || '/'}${parsed.search || ''}`;

  const socket = connect(
    { hostname, port },
    { secureTransport: isHttps ? 'on' : 'off' }
  );

  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let timedOut = false;

  const work = (async (): Promise<LiveTimingFetchResult> => {
    const encoder = new TextEncoder();
    const requestHead = [
      `GET ${targetPath} HTTP/1.1`,
      `Host: ${parsed.host}`,
      `Accept: ${opts.accept}`,
      'Accept-Encoding: identity',
      'User-Agent: LAPS-LiveTiming/1.0',
      'Connection: close',
      '',
      '',
    ].join('\r\n');

    const writer = socket.writable.getWriter();
    await writer.write(encoder.encode(requestHead));
    writer.releaseLock();

    const reader = socket.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
      while (!timedOut) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          if (total + value.byteLength > maxBytes) {
            const remaining = maxBytes - total;
            if (remaining > 0) {
              chunks.push(value.subarray(0, remaining));
              total += remaining;
            }
            break;
          }
          chunks.push(value);
          total += value.byteLength;
        }
      }
    } finally {
      reader.releaseLock();
    }

    const full = concatBytes(chunks, total);
    const parsedResp = parseHttpResponse(full);
    return {
      ok: parsedResp.status >= 200 && parsedResp.status < 300,
      status: parsedResp.status,
      body: parsedResp.body,
      transport: 'cloudflare-socket',
    };
  })();

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      timedOut = true;
      void socket.close().catch(() => undefined);
      reject(new Error('Timeout conectando con Live Timing.'));
    }, opts.timeoutMs);
  });

  try {
    return await Promise.race([work, timeoutPromise]);
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
    void socket.close().catch(() => undefined);
  }
}

async function fetchViaStandardFetch(
  urlString: string,
  opts: LiveTimingFetchOptions
): Promise<LiveTimingFetchResult> {
  const res = await fetch(urlString, {
    cache: 'no-store',
    signal: AbortSignal.timeout(opts.timeoutMs),
    headers: { Accept: opts.accept },
  });
  const body = await res.text();
  return {
    ok: res.ok,
    status: res.status,
    body,
    transport: 'fetch',
  };
}

/**
 * Connects to the rFactor Live Timing server using `cloudflare:sockets` when running on
 * Cloudflare Workers against raw IPs / non-standard ports, and falls back to standard
 * `fetch()` in local Node.js development or standard HTTPS domains.
 */
export async function fetchLiveTimingResource(
  urlString: string,
  opts: LiveTimingFetchOptions
): Promise<LiveTimingFetchResult> {
  const parsed = new URL(urlString);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Protocolo de Live Timing inválido.');
  }

  if (needsRawSocket(parsed)) {
    try {
      return await fetchViaCloudflareSocket(parsed, opts);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      // Only fall back to fetch() when `cloudflare:sockets` module is unavailable (Node.js dev)
      const isModuleUnavailable =
        message.includes('cloudflare:sockets') ||
        message.includes('Cannot find module') ||
        message.includes('ERR_UNSUPPORTED_ESM_URL_SCHEME') ||
        message.includes('Not implemented');
      if (!isModuleUnavailable) {
        throw err;
      }
    }
  }

  return fetchViaStandardFetch(urlString, opts);
}
