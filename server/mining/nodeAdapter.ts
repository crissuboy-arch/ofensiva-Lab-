/// <reference types="node" />
/** Liga handleAnalyzeUrl a um pedido/resposta Node (Vercel e middleware do Vite). */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAnalyzeUrl } from './analyzeUrlHandler.js';
import { handleSearchAds } from './searchAdsHandler.js';
import { handleReadStructure } from '../pages/structureHandler.js';
import { handleAngles } from '../creatives/anglesHandler.js';
import type { ServerEnv } from './aiAnalyze.js';

const MAX_BODY = 8 * 1024;

function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<unknown> {
  // A Vercel já entrega o corpo interpretado.
  if (req.body !== undefined) {
    return Promise.resolve(typeof req.body === 'string' ? safeParse(req.body) : req.body);
  }
  return new Promise((resolve) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        req.destroy();
        resolve(null);
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(safeParse(Buffer.concat(chunks).toString('utf8'))));
    req.on('error', () => resolve(null));
  });
}

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

type JsonHandler = (
  input: { method?: string; authorization?: string | null; body: unknown },
  env: ServerEnv
) => Promise<{ status: number; body: unknown }>;

async function serveJson(req: IncomingMessage, res: ServerResponse, env: ServerEnv, handler: JsonHandler, label: string) {
  let status = 500;
  let payload: unknown = { code: 'internal', error: 'Erro interno.' };
  try {
    const body = req.method === 'POST' ? await readJsonBody(req) : null;
    const result = await handler({ method: req.method, authorization: req.headers.authorization ?? null, body }, env);
    status = result.status;
    payload = result.body;
  } catch (e) {
    console.error(`[${label}]`, e);
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function serveAnalyzeUrl(req: IncomingMessage, res: ServerResponse, env: ServerEnv): Promise<void> {
  return serveJson(req, res, env, (i, e) => handleAnalyzeUrl(i, e), 'analyze-url');
}

export function servePageStructure(req: IncomingMessage, res: ServerResponse, env: ServerEnv): Promise<void> {
  return serveJson(req, res, env, (i, e) => handleReadStructure(i, e), 'page-structure');
}

export function serveCreativeAngles(req: IncomingMessage, res: ServerResponse, env: ServerEnv): Promise<void> {
  return serveJson(req, res, env, (i, e) => handleAngles(i, e), 'creative-angles');
}

export function serveSearchAds(req: IncomingMessage, res: ServerResponse, env: ServerEnv): Promise<void> {
  return serveJson(req, res, env, (i, e) => handleSearchAds(i, e), 'search-ads');
}
