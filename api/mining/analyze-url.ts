/// <reference types="node" />
/**
 * Função serverless (Vercel): POST /api/mining/analyze-url
 * As chaves de IA são lidas de process.env no servidor e nunca chegam ao browser.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { serveAnalyzeUrl } from '../../server/mining/nodeAdapter.js';

export const config = { maxDuration: 60 };

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return serveAnalyzeUrl(req, res, process.env);
}
