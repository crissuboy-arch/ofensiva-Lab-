import assert from 'node:assert/strict';
import http from 'node:http';
import { test } from 'node:test';
import { assertPublicUrlShape, isBlockedIp, safeFetchHtml, SafeFetchError } from '../server/mining/safeFetch';
import { extractPageFacts, findPrices } from '../server/mining/extractPage';
import { pickAiProvider, sanitizeAiReading } from '../server/mining/aiAnalyze';
import { _resetRateLimit, handleAnalyzeUrl } from '../server/mining/analyzeUrlHandler';
import { offerFromAnalysis } from '../src/lib/mining/offerFromAnalysis';
import type { AnalyzeUrlResponse } from '../src/lib/mining/analysisTypes';

test('SSRF: IPs privados, locais, de metadados e mapeados são bloqueados', () => {
  for (const ip of [
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0',
    '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:a9fe:a9fe', '64:ff9b::7f00:1',
  ]) {
    assert.equal(isBlockedIp(ip), true, ip);
  }
  for (const ip of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111', '::ffff:8.8.8.8']) {
    assert.equal(isBlockedIp(ip), false, ip);
  }
});

test('SSRF: forma do URL', () => {
  for (const bad of [
    'ftp://exemplo.pt', 'file:///etc/passwd', 'http://localhost/', 'http://api.localhost/', 'http://127.0.0.1/',
    'http://[::1]/', 'http://169.254.169.254/latest/meta-data', 'http://user:pw@exemplo.pt/', 'http://exemplo.pt:8080/',
    'http://intranet/', 'http://servidor.internal/', 'não é url',
  ]) {
    assert.throws(() => assertPublicUrlShape(bad), SafeFetchError, bad);
  }
  assert.equal(assertPublicUrlShape('https://exemplo.pt/oferta?x=1').hostname, 'exemplo.pt');
  assert.equal(assertPublicUrlShape('http://exemplo.pt:443/').hostname, 'exemplo.pt');
});

test('SSRF: um servidor em 127.0.0.1 nunca é contactado, nem por nome que resolva para lá', async () => {
  let hits = 0;
  const server = http.createServer((_req, res) => {
    hits++;
    res.end('<html>segredo</html>');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  try {
    await assert.rejects(safeFetchHtml(`http://127.0.0.1:${port}/`), SafeFetchError);
    // localtest.me resolve publicamente para 127.0.0.1 (se não houver DNS, falha na mesma).
    await assert.rejects(safeFetchHtml('http://localtest.me/'), SafeFetchError);
    assert.equal(hits, 0);
  } finally {
    server.close();
  }
});

const SAMPLE = `<!doctype html><html lang="pt-BR"><head>
<title>Método Rotina Leve &amp; Feliz</title>
<meta name="description" content="Organize a casa em 15 minutos por dia.">
<meta property="og:image" content="/img/capa.jpg">
<script>var preco = "R$ 999,00";</script><style>.x{}</style>
</head><body>
<h1>Rotina Leve</h1><h2>O método das 3 zonas</h2>
<p>De <s>R$ 97,00</s> por apenas R$ 37,90 à vista.</p>
<p>Ou 12x de R$ 3,90.</p>
<a href="https://pay.hotmart.com/X123">Comprar agora</a>
</body></html>`;

test('extração: título, descrição, imagem absoluta, títulos, preços (sem scripts) e plataforma', () => {
  const f = extractPageFacts(SAMPLE, 'https://rotina.com.br/', 'https://rotina.com.br/oferta');
  assert.equal(f.title, 'Método Rotina Leve & Feliz');
  assert.equal(f.description, 'Organize a casa em 15 minutos por dia.');
  assert.equal(f.imageUrl, 'https://rotina.com.br/img/capa.jpg');
  assert.equal(f.language, 'pt-BR');
  assert.deepEqual(f.headings, ['Rotina Leve', 'O método das 3 zonas']);
  assert.deepEqual(f.prices.map((p) => [p.raw, p.amount, p.currency]), [
    ['R$ 97,00', 97, 'BRL'],
    ['R$ 37,90', 37.9, 'BRL'],
    ['R$ 3,90', 3.9, 'BRL'],
  ]);
  assert.ok(!f.text.includes('999'), 'texto de scripts não entra');
  assert.deepEqual(f.platforms, ['Hotmart']);
});

test('preços: euro, dólar e milhares', () => {
  assert.deepEqual(findPrices('Hoje 24,90 € ou €19').map((p) => p.amount), [24.9, 19]);
  assert.deepEqual(findPrices('Only $27 or US$ 47.00').map((p) => [p.amount, p.currency]), [[27, 'USD'], [47, 'USD']]);
  assert.deepEqual(findPrices('R$ 1.997,00').map((p) => p.amount), [1997]);
});

test('IA: escolhe o primeiro fornecedor com chave E modelo; sem modelo explica o que falta', () => {
  assert.equal(pickAiProvider({ OPENAI_API_KEY: 'k' }).provider, null);
  assert.match(pickAiProvider({ OPENAI_API_KEY: 'k' }).reason!, /OPENAI_MODEL/);
  assert.equal(pickAiProvider({}).provider, null);
  assert.equal(pickAiProvider({ OPENAI_API_KEY: 'k', OPENAI_MODEL: 'm' }).provider?.id, 'openai');
  assert.equal(pickAiProvider({ GEMINI_API_KEY: 'k', GEMINI_MODEL: 'g', OPENROUTER_API_KEY: 'o', OPENROUTER_MODEL: 'r' }).provider?.id, 'gemini');
});

test('IA: resposta é validada e limitada', () => {
  const r = sanitizeAiReading({ title: 'x'.repeat(500), funnelSteps: ['a', 1, '', 'b'], countryCode: 'br', extra: 'ignorado' });
  assert.equal(r.title.length, 160);
  assert.deepEqual(r.funnelSteps, ['a', 'b']);
  assert.equal(r.countryCode, 'BR');
  assert.equal(r.promise, '');
  assert.equal('extra' in r, false);
  assert.equal(sanitizeAiReading(null).countryCode, '');
});

const okFetch = async () => ({ finalUrl: 'https://rotina.com.br/oferta', status: 200, contentType: 'text/html', body: SAMPLE });

test('endpoint: exige sessão válida', async () => {
  _resetRateLimit();
  const noAuth = await handleAnalyzeUrl({ method: 'POST', authorization: null, body: { url: 'https://a.pt' } }, {});
  assert.equal(noAuth.status, 401);
  const bad = await handleAnalyzeUrl(
    { method: 'POST', authorization: 'Bearer x', body: { url: 'https://a.pt' } },
    {},
    { verifyToken: async () => null, fetchHtml: okFetch }
  );
  assert.equal(bad.status, 401);
  const notCfg = await handleAnalyzeUrl({ method: 'POST', authorization: 'Bearer x', body: { url: 'https://a.pt' } }, {});
  assert.equal(notCfg.status, 503);
  assert.equal((await handleAnalyzeUrl({ method: 'PUT', body: null }, {})).status, 405);
  // GET é a estimativa de custo e também exige sessão.
  assert.equal((await handleAnalyzeUrl({ method: 'GET', body: null }, {})).status, 401);
});

test('endpoint: lê a página sem IA quando falta o modelo e não expõe a chave', async () => {
  _resetRateLimit();
  const res = await handleAnalyzeUrl(
    { method: 'POST', authorization: 'Bearer t', body: { url: 'https://rotina.com.br/' } },
    { OPENAI_API_KEY: 'sk-segredo' },
    { verifyToken: async () => 'u1', fetchHtml: okFetch }
  );
  assert.equal(res.status, 200);
  const body = res.body as AnalyzeUrlResponse;
  assert.equal(body.ai, null);
  assert.match(body.aiError!, /OPENAI_MODEL/);
  assert.equal(body.page.prices.length, 3);
  assert.ok(!JSON.stringify(body).includes('sk-segredo'));
  assert.ok(!('text' in body.page), 'o texto completo não volta ao browser');
});

test('endpoint: URL bloqueado devolve 400 e limite por utilizador devolve 429', async () => {
  _resetRateLimit();
  const blocked = await handleAnalyzeUrl(
    { method: 'POST', authorization: 'Bearer t', body: { url: 'http://169.254.169.254/' } },
    {},
    { verifyToken: async () => 'u1' }
  );
  assert.equal(blocked.status, 400);
  let last = 0;
  for (let i = 0; i < 21; i++) {
    last = (
      await handleAnalyzeUrl(
        { method: 'POST', authorization: 'Bearer t', body: { url: 'https://rotina.com.br/' } },
        {},
        { verifyToken: async () => 'u2', fetchHtml: okFetch }
      )
    ).status;
  }
  assert.equal(last, 429);
});

test('oferta: mapeamento real, sem dados inventados', () => {
  const { text: _t, ...page } = extractPageFacts(SAMPLE, 'https://rotina.com.br/', 'https://rotina.com.br/oferta');
  const semIa = offerFromAnalysis({ page, ai: null, aiProvider: null, aiError: 'x' }, { id: 'o1', fallbackImageUrl: 'f' });
  assert.equal(semIa.isFictionalDemo, false);
  assert.equal(semIa.countryCode, 'BR');
  assert.equal(semIa.countryName, 'Brasil');
  assert.equal(semIa.priceDisplay, 'BR · R$ 97,00');
  assert.equal(semIa.activeAds, 0);
  assert.equal(semIa.mechanism, 'Não interpretado (IA indisponível)');
  assert.equal(semIa.promise, 'Não interpretado (IA indisponível)');
  assert.equal(semIa.realAnalysis?.inferred, null);
  assert.deepEqual(semIa.realAnalysis?.observed.prices, ['R$ 97,00', 'R$ 37,90', 'R$ 3,90']);
  assert.equal(semIa.realAnalysis?.aiError, 'x');
  assert.equal(semIa.imageUrl, 'https://rotina.com.br/img/capa.jpg');
  assert.match(semIa.source!, /Leitura real · rotina\.com\.br · sem IA/);

  const comIa = offerFromAnalysis(
    {
      page,
      ai: {
        title: 'Rotina Leve', niche: 'Organização doméstica', targetAudience: 'Mães ocupadas', promise: 'Casa arrumada em 15 min',
        pains: ['Casa sempre desarrumada'], positioning: 'Método rápido para quem tem pouco tempo',
        mechanism: 'Método das 3 zonas', funnelSteps: ['Página', 'Checkout Hotmart'], differentiationOpportunities: ['Versão PT'],
        adHook: 'E se 15 minutos bastassem?', mainPrice: 'R$ 37,90', countryCode: 'BR',
      },
      aiProvider: 'openai · m',
      aiError: null,
    },
    { id: 'o2', fallbackImageUrl: 'f' }
  );
  assert.equal(comIa.priceDisplay, 'BR · R$ 37,90');
  assert.equal(comIa.priceNumericEur, 6.44);
  assert.equal(comIa.mechanism, 'Método das 3 zonas');
  assert.match(comIa.source!, /IA \(openai · m\)/);
  assert.deepEqual(comIa.realAnalysis?.inferred?.pains, ['Casa sempre desarrumada']);
  assert.equal(comIa.realAnalysis?.inferred?.positioning, 'Método rápido para quem tem pouco tempo');
  assert.equal(comIa.activeAds, 0);
  assert.equal(comIa.daysRunning, 0);
});

test('endpoint: se a IA falhar, a extração real é preservada e o erro é devolvido', async () => {
  _resetRateLimit();
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async () => new Response(JSON.stringify({ error: { message: 'quota excedida' } }), { status: 429 })) as typeof fetch;
  try {
    const res = await handleAnalyzeUrl(
      { method: 'POST', authorization: 'Bearer t', body: { url: 'https://rotina.com.br/' } },
      { OPENAI_API_KEY: 'k', OPENAI_MODEL: 'gpt-4.1-mini' },
      { verifyToken: async () => 'u3', fetchHtml: okFetch }
    );
    assert.equal(res.status, 200);
    const body = res.body as AnalyzeUrlResponse;
    assert.equal(body.ai, null);
    assert.match(body.aiError!, /A IA falhou: openai respondeu 429: quota excedida/);
    assert.equal(body.page.title, 'Método Rotina Leve & Feliz');
    assert.equal(body.page.prices.length, 3);
    const offer = offerFromAnalysis(body, { id: 'o3', fallbackImageUrl: 'f' });
    assert.equal(offer.isFictionalDemo, false);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('IA: dores e posicionamento são validados e limitados', () => {
  const r = sanitizeAiReading({ pains: ['a', 'b', 'c', 'd', 'e', 'f'], positioning: 'p'.repeat(400) });
  assert.equal(r.pains.length, 5);
  assert.equal(r.positioning.length, 300);
});

test('preço principal: a IA só escolhe entre preços observados', () => {
  const { text: _t, ...page } = extractPageFacts(SAMPLE, 'https://rotina.com.br/', 'https://rotina.com.br/oferta');
  const ai = { title: '', niche: '', targetAudience: '', promise: '', pains: [], mechanism: '', positioning: '', funnelSteps: [], differentiationOpportunities: [], adHook: '', countryCode: '' };
  const pick = (mainPrice: string) => offerFromAnalysis({ page, ai: { ...ai, mainPrice }, aiProvider: 'x', aiError: null }, { id: 'p', fallbackImageUrl: 'f' }).priceDisplay;
  assert.equal(pick('R$ 37,90 à vista'), 'BR · R$ 37,90');
  assert.equal(pick('R$ 49,00'), 'BR · R$ 97,00', 'preço inexistente na página é ignorado');
  assert.equal(pick('R$ 3,9'), 'BR · R$ 97,00', 'não aceita correspondência parcial');
});
