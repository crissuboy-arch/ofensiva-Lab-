/// <reference types="node" />
/**
 * Função serverless (Vercel): POST /api/mining/search-ads
 * Pesquisa anúncios ativos na Meta Ad Library via Apify. O token fica no servidor.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { serveSearchAds } from '../../server/mining/nodeAdapter.js';

// Uma pesquisa no Apify demora ~1 minuto.
export const config = { maxDuration: 180 };

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return serveSearchAds(req, res, process.env);
}
