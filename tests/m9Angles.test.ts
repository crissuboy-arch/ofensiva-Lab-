import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_ANGLE_CALLS, _resetAnglesRateLimit, filterAngles, handleAngles, sanitizeBrief } from '../server/creatives/anglesHandler';

const ok = async () => 'user-1';
const brief = { productName: 'Rotina Leve', transformation: 'Casa arrumada sem stress', mechanism: 'Método das 4 zonas', price: 'R$ 47,00', deliverables: ['Guia PDF'], objective: 'conversao' };
const env = { OPENAI_API_KEY: 'sk-teste', OPENAI_MODEL: 'gpt-4.1-mini' };
const angle = (o: Record<string, unknown> = {}) => ({ label: 'Desejo', hook: 'Casa arrumada sem stress.', headline: 'Rotina Leve', subheadline: 'Com o Método das 4 zonas', primaryText: 'Rotina Leve por R$ 47,00.', cta: 'Quero começar', bullets: ['Guia PDF'], ...o });

test('M9 IA: sessão, briefing, configuração e estimativa', async () => {
  _resetAnglesRateLimit();
  assert.equal((await handleAngles({ method: 'POST', authorization: null, body: { brief } }, env)).status, 401);
  assert.equal((await handleAngles({ method: 'GET', authorization: 'Bearer t', body: null }, env)).status, 405);
  assert.equal((await handleAngles({ method: 'POST', authorization: 'Bearer t', body: { brief: {} } }, env, { verifyToken: ok })).status, 400);
  assert.equal((await handleAngles({ method: 'POST', authorization: 'Bearer t', body: { brief } }, {}, { verifyToken: ok })).status, 503);
  let called = false;
  const dry = await handleAngles({ method: 'POST', authorization: 'Bearer t', body: { brief, dryRun: true } }, env, {
    verifyToken: ok,
    call: async () => {
      called = true;
      throw new Error('não devia chamar');
    },
  });
  assert.equal(dry.status, 200);
  assert.ok('estimateUsd' in dry.body);
  assert.equal(called, false);
});

test('M9 IA: filtra testemunhos, números inventados e escassez', () => {
  const b = sanitizeBrief(brief)!;
  const r = filterAngles(
    {
      angles: [
        angle(),
        angle({ hook: 'Mais de 3.000 mães já mudaram' }),
        angle({ primaryText: 'Veja o depoimento da Ana' }),
        angle({ cta: 'Só hoje!' }),
        angle({ subheadline: '90% menos tempo' }),
        angle({ hook: '' }),
      ],
    },
    b
  );
  assert.equal(r.angles.length, 1);
  assert.equal(r.discarded, 5);
  assert.equal(filterAngles(null, b).angles.length, 0);
});

test('M9 IA: resposta válida e limite por conta', async () => {
  _resetAnglesRateLimit();
  const call = async () => ({ raw: { angles: [angle(), angle({ label: 'Mecanismo', hook: 'Conheça o Método das 4 zonas' })] }, inputTokens: 900, outputTokens: 400 });
  const res = await handleAngles({ method: 'POST', authorization: 'Bearer t', body: { brief, count: 4 } }, env, { verifyToken: ok, call, now: () => 1000 });
  assert.equal(res.status, 200);
  assert.ok('angles' in res.body && res.body.angles.length === 2 && res.body.usage.inputTokens === 900);
  for (let i = 1; i < MAX_ANGLE_CALLS; i++) await handleAngles({ method: 'POST', authorization: 'Bearer t', body: { brief } }, env, { verifyToken: ok, call, now: () => 1000 });
  assert.equal((await handleAngles({ method: 'POST', authorization: 'Bearer t', body: { brief } }, env, { verifyToken: ok, call, now: () => 2000 })).status, 429);
  _resetAnglesRateLimit();
  const empty = await handleAngles({ method: 'POST', authorization: 'Bearer t', body: { brief } }, env, { verifyToken: ok, call: async () => ({ raw: { angles: [angle({ hook: '5 mil clientes' })] }, inputTokens: 1, outputTokens: 1 }) });
  assert.equal(empty.status, 502);
});
