/// <reference types="node" />
/**
 * Leitura de páginas externas com proteção contra SSRF.
 *
 * - Só http/https, portas 80/443, sem credenciais no URL.
 * - O IP é validado no momento da ligação (lookup próprio), o que também
 *   cobre DNS rebinding: a ligação usa exatamente o IP que foi validado.
 * - Cada redirecionamento é validado de novo (máx. 3).
 * - Tempo limite total e limite de tamanho (já descomprimido).
 */
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import zlib from 'node:zlib';
import type { Readable } from 'node:stream';

export class SafeFetchError extends Error {
  constructor(
    message: string,
    readonly kind: 'blocked_url' | 'fetch_failed' | 'not_html'
  ) {
    super(message);
  }
}

const blocked = new net.BlockList();
for (const [addr, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(addr, prefix, 'ipv4');
}
for (const [addr, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b::', 96],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
] as const) {
  blocked.addSubnet(addr, prefix, 'ipv6');
}

/** true se o IP for privado, local, reservado ou de metadados. */
export function isBlockedIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return blocked.check(ip, 'ipv4');
  if (family === 6) {
    const lower = ip.toLowerCase();
    // IPv4 mapeado (::ffff:a.b.c.d) ou compatível (::a.b.c.d)
    const mapped = lower.match(/^::(?:ffff:(?:0:)?)?(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isBlockedIp(mapped[1]);
    const hexMapped = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMapped) {
      const hi = parseInt(hexMapped[1], 16);
      const lo = parseInt(hexMapped[2], 16);
      return isBlockedIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    if (lower.startsWith('::ffff:')) return true;
    return blocked.check(ip, 'ipv6');
  }
  return true;
}

/** Valida a forma do URL (sem DNS). Lança SafeFetchError. */
export function assertPublicUrlShape(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SafeFetchError('URL inválido.', 'blocked_url');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new SafeFetchError('Só são aceites endereços http:// ou https://.', 'blocked_url');
  }
  if (url.username || url.password) {
    throw new SafeFetchError('O URL não pode conter credenciais.', 'blocked_url');
  }
  if (url.port && url.port !== '80' && url.port !== '443') {
    throw new SafeFetchError('Só são aceites as portas 80 e 443.', 'blocked_url');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new SafeFetchError('Endereços locais ou internos não são permitidos.', 'blocked_url');
  }
  if (net.isIP(host) && isBlockedIp(host)) {
    throw new SafeFetchError('Endereços IP privados ou reservados não são permitidos.', 'blocked_url');
  }
  if (!net.isIP(host) && !host.includes('.')) {
    throw new SafeFetchError('Indique um domínio público completo.', 'blocked_url');
  }
  return url;
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void;

/** Resolve o nome e recusa se QUALQUER endereço for bloqueado. */
function guardedLookup(hostname: string, options: dns.LookupOptions, callback: LookupCallback): void {
  dns.lookup(hostname, { all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(err, '', 4);
    if (!addresses.length || addresses.some((a) => isBlockedIp(a.address))) {
      const e = new SafeFetchError('O domínio aponta para um endereço privado ou reservado.', 'blocked_url');
      return callback(e as unknown as NodeJS.ErrnoException, '', 4);
    }
    if (options.all) return callback(null, addresses);
    const wanted = options.family === 6 ? 6 : options.family === 4 ? 4 : 0;
    const pick = addresses.find((a) => !wanted || a.family === wanted) ?? addresses[0];
    callback(null, pick.address, pick.family);
  });
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
}

export interface SafeFetchResult {
  finalUrl: string;
  status: number;
  contentType: string;
  body: string;
}

function decodeBody(buf: Buffer, contentType: string): string {
  const headerCharset = contentType.match(/charset=["']?([\w-]+)/i)?.[1];
  const head = buf.subarray(0, 4096).toString('latin1');
  const metaCharset =
    head.match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1] ?? undefined;
  const charset = (headerCharset || metaCharset || 'utf-8').toLowerCase();
  try {
    return new TextDecoder(charset).decode(buf);
  } catch {
    return new TextDecoder('utf-8').decode(buf);
  }
}

function requestOnce(
  url: URL,
  signal: AbortSignal,
  maxBytes: number
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer | null }> {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === 'https:' ? https : http;
    const req = mod.request(
      url,
      {
        method: 'GET',
        lookup: guardedLookup as unknown as net.LookupFunction,
        signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; RadarOfertas/1.0; +leitura-de-pagina)',
          Accept: 'text/html,application/xhtml+xml;q=0.9,text/plain;q=0.5,*/*;q=0.1',
          'Accept-Language': 'pt-PT,pt;q=0.9,pt-BR;q=0.8,es;q=0.6,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.resume();
          return resolve({ status, headers: res.headers, body: null });
        }
        let stream: Readable = res;
        const enc = String(res.headers['content-encoding'] || '').toLowerCase();
        if (enc === 'gzip' || enc === 'x-gzip') stream = res.pipe(zlib.createGunzip());
        else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
        else if (enc === 'br') stream = res.pipe(zlib.createBrotliDecompress());

        const chunks: Buffer[] = [];
        let size = 0;
        let truncated = false;
        stream.on('data', (chunk: Buffer) => {
          if (truncated) return;
          size += chunk.length;
          if (size > maxBytes) {
            // Guarda o que couber: chega para ler a página; corta o resto.
            chunks.push(chunk.subarray(0, chunk.length - (size - maxBytes)));
            truncated = true;
            res.destroy();
            resolve({ status, headers: res.headers, body: Buffer.concat(chunks) });
            return;
          }
          chunks.push(chunk);
        });
        stream.on('end', () => !truncated && resolve({ status, headers: res.headers, body: Buffer.concat(chunks) }));
        stream.on('error', (e) => !truncated && reject(e));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

export async function safeFetchHtml(rawUrl: string, opts: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const timeoutMs = opts.timeoutMs ?? 10_000;
  const maxBytes = opts.maxBytes ?? 2 * 1024 * 1024;
  const maxRedirects = opts.maxRedirects ?? 3;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let url = assertPublicUrlShape(rawUrl);

  try {
    for (let hop = 0; ; hop++) {
      let res;
      try {
        res = await requestOnce(url, controller.signal, maxBytes);
      } catch (e) {
        if (e instanceof SafeFetchError) throw e;
        if (controller.signal.aborted) {
          throw new SafeFetchError(`A página demorou mais de ${Math.round(timeoutMs / 1000)} s a responder.`, 'fetch_failed');
        }
        const code = (e as NodeJS.ErrnoException).code;
        if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
          throw new SafeFetchError('O domínio não existe ou não foi encontrado.', 'fetch_failed');
        }
        throw new SafeFetchError(`Não foi possível ligar à página (${code ?? 'erro de rede'}).`, 'fetch_failed');
      }

      if (res.body === null) {
        if (hop >= maxRedirects) throw new SafeFetchError('Demasiados redirecionamentos.', 'fetch_failed');
        const next = new URL(String(res.headers.location), url);
        url = assertPublicUrlShape(next.toString());
        continue;
      }

      const contentType = String(res.headers['content-type'] || '');
      if (res.status >= 400) {
        throw new SafeFetchError(`A página respondeu com o erro ${res.status}.`, 'fetch_failed');
      }
      if (contentType && !/text\/html|application\/xhtml\+xml|text\/plain/i.test(contentType)) {
        throw new SafeFetchError(`O endereço não é uma página web (${contentType.split(';')[0]}).`, 'not_html');
      }
      return { finalUrl: url.toString(), status: res.status, contentType, body: decodeBody(res.body, contentType) };
    }
  } finally {
    clearTimeout(timer);
  }
}
