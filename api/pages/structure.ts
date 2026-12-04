/// <reference types="node" />
/** Função serverless (Vercel): POST /api/pages/structure (M8, sem IA). */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { servePageStructure } from '../../server/mining/nodeAdapter.js';

export const config = { maxDuration: 30 };

export default function handler(req: IncomingMessage, res: ServerResponse) {
  return servePageStructure(req, res, process.env);
}
