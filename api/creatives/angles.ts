/// <reference types="node" />
/** Função serverless (Vercel): POST /api/creatives/angles (M9.1, ângulos com IA, opcional). */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { serveCreativeAngles } from '../../server/mining/nodeAdapter.js';

export const config = { maxDuration: 60 };

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return serveCreativeAngles(req, res, process.env);
}
