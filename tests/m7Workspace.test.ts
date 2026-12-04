import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WatchedOffer } from '../src/types/radar';
import {
  AUTO_VERSION_INTERVAL_MS,
  BRIEFING_FIELDS,
  MAX_WORKSPACE_VERSIONS,
  briefingProgress,
  createManualVersion,
  createWorkspace,
  duplicateWorkspace,
  maybeAutoVersion,
  parsePrice,
  pendingDraft,
  recordFieldsFromWorkspace,
  restoreWorkspaceVersion,
  setBriefingField,
  simulateFunnel,
  updateWorkspace,
  workspaceFromIdea,
  workspaceFromMinedOffer,
} from '../src/lib/offers/workspace';

const T0 = '2026-12-04T10:00:00.000Z';
const at = (min: number) => new Date(Date.parse(T0) + min * 60_000).toISOString();

const minedOffer = (withIntel: boolean): WatchedOffer =>
  ({
    id: 'mined-1',
    title: 'TESTE M7 Rotina Leve',
    niche: 'Produtividade materna',
    countryCode: 'BR',
    countryName: 'Brasil',
    priceDisplay: 'R$ 97,00',
    priceNumericEur: 16,
    activeAds: 0,
    daysRunning: 0,
    isHot: false,
    imageUrl: 'x',
    imageAlt: 'x',
    url: 'https://exemplo.test/',
    targetAudience: 'Mães que trabalham',
    promise: 'Rotina organizada em 21 dias',
    mechanism: 'Método de 3 blocos',
    funnelSteps: [],
    adHook: '',
    isWatched: true,
    intel: withIntel
      ? {
          currentId: 'v1',
          versions: [
            {
              id: 'v1',
              createdAt: T0,
              source: 'ai',
              provider: 'openai',
              model: 'gpt-4.1-mini',
              promptVersion: 'oferta-v2',
              usage: null,
              report: {
                observed: {} as never,
                hypothesis: {
                  avatar: 'Mãe com emprego a tempo inteiro',
                  targetAudience: 'Mães que trabalham',
                  promise: 'Rotina organizada em 21 dias',
                  mechanism: 'Método de 3 blocos',
                  positioning: 'Simples',
                  pains: ['Falta de tempo', 'Casa desarrumada'],
                  desires: ['Ter tempo livre'],
                  objections: [],
                  argumentStructure: [],
                  orderBumps: ['Planner impresso (provável)'],
                  upsells: [],
                  angles: ['Versão para pais solteiros'],
                  adHook: '',
                  unverifiedQuotes: 0,
                } as never,
                unavailable: [],
              } as never,
            },
          ],
        }
      : undefined,
  }) as WatchedOffer;

test('M7 briefing: 17 pontos do pedido, progresso só nos obrigatórios', () => {
  const ids = BRIEFING_FIELDS.map((f) => f.id);
  for (const id of ['niche', 'avatar', 'problem', 'desire', 'transformation', 'mechanism', 'positioning', 'angle', 'proof', 'mainProduct', 'deliverables', 'bonuses', 'price', 'guarantee', 'orderBumps', 'upsells', 'downsells', 'language', 'currency']) {
    assert.ok(ids.includes(id as never), id);
  }
  let ws = createWorkspace({ name: 'X' }, T0);
  const p0 = briefingProgress(ws.briefing);
  assert.equal(p0.filled, 0);
  assert.equal(p0.pct, 0);
  ws = setBriefingField(ws, 'niche', 'Culinária', at(1));
  ws = setBriefingField(ws, 'deliverables', 'Ebook\n\nVídeos', at(1));
  ws = setBriefingField(ws, 'bonuses', 'Bónus', at(1)); // opcional: não conta
  const p1 = briefingProgress(ws.briefing);
  assert.equal(p1.filled, 2);
  assert.ok(!p1.missing.some((f) => f.id === 'niche'));
  assert.equal(ws.origins.niche, 'user');
  assert.deepEqual(ws.briefing.deliverables, ['Ebook', '', 'Vídeos']);
});

test('M7 mineração: só o mercado entra no briefing; mecanismo, preço e garantia do concorrente não', () => {
  const ws = workspaceFromMinedOffer(minedOffer(true), T0);
  assert.equal(ws.briefing.niche, 'Produtividade materna');
  assert.equal(ws.briefing.avatar, 'Mãe com emprego a tempo inteiro');
  assert.equal(ws.origins.avatar, 'ai');
  assert.deepEqual(ws.briefing.pains, ['Falta de tempo', 'Casa desarrumada']);
  assert.equal(ws.briefing.angle, 'Versão para pais solteiros');
  assert.equal(ws.briefing.language, 'pt-BR');
  assert.equal(ws.briefing.currency, 'BRL');
  assert.equal(ws.origins.currency, 'page');
  assert.equal(ws.briefing.mechanism, '');
  assert.equal(ws.briefing.price, '');
  assert.equal(ws.briefing.guarantee, '');
  assert.equal(ws.briefing.transformation, '');
  assert.deepEqual(ws.sourceOfferIds, ['mined-1']);
  assert.equal(ws.versions.length, 1);
  assert.equal(ws.versions[0].source, 'created');
});

test('M7 mineração sem relatório e ideia escrita', () => {
  const ws = workspaceFromMinedOffer(minedOffer(false), T0);
  assert.equal(ws.briefing.avatar, 'Mães que trabalham');
  assert.equal(ws.origins.avatar, 'ai');
  assert.equal(ws.briefing.pains.length, 0);
  const idea = workspaceFromIdea('Curso de cerâmica', '  aulas em casa  ', T0, { language: 'pt-PT', currency: 'EUR' });
  assert.equal(idea.ideaNote, 'aulas em casa');
  assert.equal(idea.briefing.currency, 'EUR');
  assert.equal(idea.origins.language, 'user');
  assert.deepEqual(idea.sourceOfferIds, []);
});

test('M7 calculadora: bumps, upsells, downsells sobre quem recusou e taxas', () => {
  const r = simulateFunnel({
    mainPrice: 100,
    feePct: 10,
    feeFixed: 1,
    buyers: 100,
    items: [
      { id: 'b', kind: 'bump', name: 'Bump', price: 20, takeRatePct: 30 },
      { id: 'u', kind: 'upsell', name: 'Up', price: 200, takeRatePct: 10 },
      { id: 'd', kind: 'downsell', name: 'Down', price: 50, takeRatePct: 20 },
    ],
  });
  assert.equal(r.grossMain, 10000);
  assert.equal(r.grossBumps, 600);
  assert.equal(r.grossUpsells, 2000);
  assert.equal(r.grossDownsells, 900); // 90 recusaram × 20% × 50
  assert.equal(r.gross, 13500);
  assert.equal(r.transactions, 128); // 100 + 10 + 18
  assert.equal(r.fees, 1350 + 128);
  assert.equal(r.net, 13500 - 1478);
  assert.equal(r.aovGross, 135);
  // entradas inválidas não rebentam
  const z = simulateFunnel({ mainPrice: -5, feePct: 500, feeFixed: NaN, buyers: 0, items: [{ id: 'x', kind: 'bump', name: '', price: 10, takeRatePct: 150 }] });
  assert.equal(z.gross, 0);
  assert.equal(z.aovGross, 0);
});

test('M7 preço escrito → número', () => {
  assert.equal(parsePrice('R$ 97,00'), 97);
  assert.equal(parsePrice('1.297,90 €'), 1297.9);
  assert.equal(parsePrice('$47.50'), 47.5);
  assert.equal(parsePrice('1,297'), 1297);
  assert.equal(parsePrice('grátis'), 0);
});

test('M7 versões: automática a cada 10 min, manual, limite de 30', () => {
  let ws = createWorkspace({ name: 'X' }, T0);
  ws = setBriefingField(ws, 'niche', 'A', at(1));
  assert.equal(maybeAutoVersion(ws, at(2)).versions.length, 1, 'menos de 10 min: não cria');
  ws = maybeAutoVersion(ws, at(1 + AUTO_VERSION_INTERVAL_MS / 60_000));
  assert.equal(ws.versions.length, 2);
  assert.equal(maybeAutoVersion(ws, at(60)).versions.length, 2, 'sem mudanças: não cria');
  const named = createManualVersion(ws, 'Nome para a automática', at(61))!;
  assert.equal(named.versions.length, 3, 'pode dar nome ao estado de uma versão automática');
  assert.equal(createManualVersion(named, 'repetida', at(61)), null, 'sem mudanças desde a última manual: não cria');
  ws = setBriefingField(ws, 'niche', 'B', at(62));
  ws = createManualVersion(ws, 'Versão B', at(63))!;
  assert.equal(ws.versions.at(-1)!.label, 'Versão B');
  for (let i = 0; i < 40; i++) {
    ws = setBriefingField(ws, 'niche', `n${i}`, at(100 + i));
    ws = createManualVersion(ws, '', at(100 + i))!;
  }
  assert.equal(ws.versions.length, MAX_WORKSPACE_VERSIONS);
});

test('M7 voltar a uma versão: guarda o atual antes e nada se apaga', () => {
  let ws = createWorkspace({ name: 'Original' }, T0);
  const first = ws.versions[0].id;
  ws = setBriefingField(ws, 'niche', 'Mudado', at(1));
  ws = updateWorkspace(ws, { name: 'Renomeado' }, at(1));
  const restored = restoreWorkspaceVersion(ws, first, at(2))!;
  assert.equal(restored.name, 'Original');
  assert.equal(restored.briefing.niche, '');
  assert.equal(restored.versions.length, 3);
  assert.equal(restored.versions[1].label, 'Antes de repor');
  assert.equal(restored.versions[1].snapshot.briefing.niche, 'Mudado');
  assert.equal(restored.versions[2].source, 'restore');
  assert.equal(restored.versions[2].basedOn, first);
  assert.equal(restoreWorkspaceVersion(ws, 'nao-existe', at(3)), null);
});

test('M7 duplicar, navegação e campos do card de Ofertas', () => {
  let ws = workspaceFromMinedOffer(minedOffer(true), T0);
  ws = setBriefingField(ws, 'price', 'R$ 47,00', at(1));
  ws = setBriefingField(ws, 'transformation', 'Rotina em 2 semanas', at(1));
  const dup = duplicateWorkspace(ws, 'Cópia', at(2));
  assert.equal(dup.name, 'Cópia');
  assert.equal(dup.briefing.price, 'R$ 47,00');
  assert.equal(dup.versions.length, 1);
  assert.notEqual(dup.versions[0].id, ws.versions[0].id);
  const nav = updateWorkspace(ws, { activeStep: 'copy' }, at(9));
  assert.equal(nav.updatedAt, ws.updatedAt, 'mudar de etapa não conta como edição');
  const rec = recordFieldsFromWorkspace(ws);
  assert.equal(rec.priceNumeric, 47);
  assert.equal(rec.isPriceSuggestedByAi, false);
  assert.equal(rec.promise, 'Rotina em 2 semanas');
  assert.equal(rec.currencyCode, 'BRL');
  assert.equal(rec.mechanism, undefined);
});

test('M7 rascunho local: só é oferecido se for mais recente e diferente', () => {
  const saved = createWorkspace({ name: 'X' }, T0);
  const newer = setBriefingField(saved, 'niche', 'Novo', at(5));
  assert.ok(pendingDraft({ offerId: 'o1', savedAt: at(5), workspace: newer }, 'o1', saved));
  assert.equal(pendingDraft({ offerId: 'o2', savedAt: at(5), workspace: newer }, 'o1', saved), null);
  assert.equal(pendingDraft({ offerId: 'o1', savedAt: T0, workspace: saved }, 'o1', newer), null);
  assert.equal(pendingDraft(null, 'o1', saved), null);
});
