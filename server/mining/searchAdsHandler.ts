/// <reference types="node" />
/**
 * POST /api/mining/search-ads  { query, country }
 * Pesquisa anúncios ativos na Meta Ad Library (Apify), com sessão obrigatória
 * e limites de custo por utilizador.
 */
import {
  ADS_PER_SEARCH,
  APIFY_PRICE_PER_AD_USD,
  type AdLibraryCountry,
  type AnalyzeUrlErrorBody,
  type SearchAdsResponse,
} from '../../src/lib/mining/analysisTypes.js';
import type { ServerEnv } from './aiAnalyze.js';
import { ApifyError, searchAdLibrary } from './adSearch.js';
import { verifySupabaseToken } from './analyzeUrlHandler.js';

export interface SearchAdsResult {
  status: number;
  body: SearchAdsResponse | AnalyzeUrlErrorBody;
}

export interface SearchAdsDeps {
  verifyToken?: (token: string, env: ServerEnv) => Promise<string | null>;
  search?: typeof searchAdLibrary;
  now?: () => number;
}

const COUNTRIES: AdLibraryCountry[] = ['PT', 'BR', 'ES', 'US', 'ALL'];

/** Limites por utilizador (por instância do servidor). */
export const SEARCHES_PER_HOUR = 10;
export const MAX_USD_PER_DAY = 2;

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const history = new Map<string, { at: number; usd: number }[]>();

export function _resetAdSearchLimits() {
  history.clear();
}

function checkBudget(userId: string, now: number): string | null {
  const list = (history.get(userId) ?? []).filter((h) => now - h.at < DAY);
  history.set(userId, list);
  if (list.filter((h) => now - h.at < HOUR).length >= SEARCHES_PER_HOUR) {
    return `Limite de ${SEARCHES_PER_HOUR} pesquisas por hora atingido. Tente mais tarde.`;
  }
  const spent = list.reduce((s, h) => s + h.usd, 0);
  if (spent + ADS_PER_SEARCH * APIFY_PRICE_PER_AD_USD > MAX_USD_PER_DAY + 1e-9) {
    return `Limite diário de ${MAX_USD_PER_DAY.toFixed(2)} USD em pesquisas de anúncios atingido.`;
  }
  return null;
}

const fail = (status: number, code: AnalyzeUrlErrorBody['code'], error: string): SearchAdsResult => ({
  status,
  body: { code, error },
});

export async function handleSearchAds(
  input: { method?: string; authorization?: string | null; body: unknown },
  env: ServerEnv,
  deps: SearchAdsDeps = {}
): Promise<SearchAdsResult> {
  if (input.method && input.method !== 'POST') return fail(405, 'bad_request', 'Use POST.');

  const token = input.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) return fail(401, 'unauthorized', 'Inicie sessão para pesquisar anúncios reais.');
  let userId: string | null;
  try {
    userId = await (deps.verifyToken ?? verifySupabaseToken)(token, env);
  } catch (e) {
    if (e instanceof Error && e.message === 'not_configured') {
      return fail(503, 'not_configured', 'O servidor não tem o Supabase configurado.');
    }
    return fail(502, 'internal', 'Não foi possível validar a sessão. Tente de novo.');
  }
  if (!userId) return fail(401, 'unauthorized', 'Sessão inválida ou expirada. Inicie sessão de novo.');

  const apifyToken = env.APIFY_API_TOKEN?.trim();
  if (!apifyToken) return fail(503, 'not_configured', 'A pesquisa de anúncios não está configurada no servidor (APIFY_API_TOKEN).');

  const body = (input.body && typeof input.body === 'object' ? input.body : {}) as { query?: unknown; country?: unknown };
  const query = typeof body.query === 'string' ? body.query.replace(/\s+/g, ' ').trim() : '';
  if (query.length < 2 || query.length > 80) {
    return fail(400, 'bad_request', 'Indique uma palavra-chave entre 2 e 80 caracteres.');
  }
  const country = (typeof body.country === 'string' ? body.country.toUpperCase() : 'ALL') as AdLibraryCountry;
  if (!COUNTRIES.includes(country)) return fail(400, 'bad_request', 'País não suportado.');

  const now = (deps.now ?? Date.now)();
  const blocked = checkBudget(userId, now);
  if (blocked) return fail(429, 'rate_limited', blocked);

  // Conta o custo máximo já antes de chamar (pedidos em paralelo não escapam ao limite);
  // depois acerta para o custo real.
  const entry = { at: now, usd: ADS_PER_SEARCH * APIFY_PRICE_PER_AD_USD };
  history.get(userId)!.push(entry);

  try {
    const { libraryUrl, ads } = await (deps.search ?? searchAdLibrary)(apifyToken, query, country);
    entry.usd = ads.length * APIFY_PRICE_PER_AD_USD;
    return {
      status: 200,
      body: {
        query,
        country,
        libraryUrl,
        ads,
        estimatedCostUsd: Math.round(entry.usd * 1000) / 1000,
        searchedAt: new Date(now).toISOString(),
      },
    };
  } catch (e) {
    if (e instanceof ApifyError) return fail(502, 'upstream_failed', e.message);
    if (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError')) {
      return fail(504, 'upstream_failed', 'A pesquisa demorou demasiado tempo. Tente de novo.');
    }
    console.warn('[search-ads]', e);
    return fail(502, 'upstream_failed', 'Não foi possível contactar o Apify.');
  }
}
