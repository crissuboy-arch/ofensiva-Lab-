# M9.1 — Fábrica de criativos (sem custo de imagem)

**Estado:** implementada e à espera de aprovação. Branch `m9-fabrica-criativos`, criada a partir da `main` local (`5f152fd`, com a M8 integrada). A `main` remota não foi alterada.
**SQL:** nenhum.
- Os criativos ficam em `CreativeAsset`, que a sincronização já guarda em `creatives.data`.
- A biblioteca de imagens e logótipos fica em `OfferRecord.creativeLibrary`, dentro de `built_offers.data`.

**IA:** opcional e só para texto.
- Os ângulos e a copy vêm, por defeito, de regras aplicadas ao briefing, sem custo.
- O botão "Gerar com IA" usa o fornecedor de texto já configurado no servidor. Mostra uma estimativa de custo antes de correr.
- **Não há imagens por IA nesta fase.** Ficam para a M9.2.

## Regra principal
Os criativos usam **só o que está no briefing** do projeto de oferta (M7). O que falta fica **"Por escrever"**.

Nunca se inventam:
- depoimentos;
- resultados;
- números;
- contagens de clientes;
- selos;
- escassez.

O desempenho aparece sempre como **"Por testar"** ou **"sem dados reais"**. Não há CTR estimado.

## O que muda

### 1. Briefing → ângulos
- `briefFromOffer` lê o briefing do projeto: produto, avatar, problema, transformação, mecanismo, dores, entregáveis, order bumps, preço e garantia.
- `anglesFromBrief` cria um ângulo por tipo, **só quando o campo existe**. Os tipos são:
  - dor;
  - desejo;
  - mecanismo;
  - kit;
  - comparação (antes/depois do método, nunca de pessoas);
  - avatar;
  - garantia;
  - oferta.
- Com o briefing vazio sai um único ângulo, todo "Por escrever".
- Os testes confirmam que qualquer número nos ângulos existe no briefing.

### 2. Ângulos com IA (opcional)
- Endpoint `POST /api/creatives/angles`, só no servidor.
- **Sessão obrigatória** (401). Sem sessão, o painel diz que é preciso iniciar sessão e mantém os ângulos do briefing.
- `dryRun: true` devolve só a estimativa (`estimateUsd`, fornecedor, modelo) sem chamar a IA. O painel mostra-a e pede confirmação antes de gerar.
- Limite de 10 pedidos por conta a cada 10 minutos (429). Sem fornecedor configurado, responde 503.
- O pedido usa um prompt de sistema próprio (`angulos-v1`) e um esquema JSON estrito.
- **Filtro no servidor:** descarta qualquer ângulo que tenha:
  - depoimentos, avaliações ou reviews;
  - resultados garantidos;
  - escassez ("só hoje", "últimas vagas", contagem regressiva);
  - selos ou prémios;
  - curas;
  - percentagens;
  - números que não estejam no briefing.
- Se todos forem descartados, responde 502.
- No cartão, os ângulos da IA ficam marcados "Sugestão da IA".

### 3. Formatos e modelos
- Formatos: 1:1 (1080×1080), 4:5 (1080×1350), 9:16 (1080×1920) e **16:9 (1920×1080, novo)**.
- Modelos de composição:

| Modelo | Formatos |
|---|---|
| Mockup de eBook / kit | todos |
| Telemóvel / tablet | todos |
| Tipográfico | todos |
| Infográfico | todos |
| Comparação (antes/depois do método) | todos |
| Carrossel | 1:1 e 4:5 (capa, pontos, CTA; exporta ZIP) |
| Story | 9:16 (zonas seguras no topo e no fundo) |
| Imagem de order bump | 1:1, 4:5 e 16:9 (vem dos order bumps do briefing) |

- O infográfico segue o nível visual dos PDFs de referência do dono:
  - paleta editorial creme, verde e dourado;
  - título com serifa;
  - caixa de objetivo;
  - passos numerados;
  - régua com losango;
  - chips no rodapé.

### 4. Variantes
- "Gerar N variantes": modelos × formatos suportados × variantes por modelo (1–4). Máximo de 48 por lote.
- Variantes do mesmo modelo usam ângulos e paletas diferentes.
- No lote é possível:
  - escolher quais guardar;
  - "Regenerar só esta", que muda o ângulo e a paleta e mantém o modelo, o formato, a imagem e o corte;
  - "Descartar lote";
  - "Guardar N na biblioteca".

### 5. Editor
- Campos:
  - título, subtítulo e objetivo;
  - antes/depois;
  - diapositivos do carrossel;
  - pontos, CTA, selo de texto e texto principal.
- Estilo: paleta, fonte (serifa ou sans) e cinco cores.
- Composição: posições do texto, da imagem e do logótipo; imagem e logótipo da biblioteca; corte com zoom, x e y.
- Ações:
  - "Guardar versão" com nome, e "Repor" (até 20 versões);
  - "Regenerar este";
  - "Duplicar";
  - mudar de formato.
- Alterar o texto marca a copy como "Escrita por si".
- **Verificação antes de exportar:**
  - erro: "Por escrever" ou título em falta;
  - avisos:
    - prova social, números, percentagens ou escassez;
    - contraste do texto abaixo de 4,5 ou do botão abaixo de 3;
    - título longo;
    - mockup sem imagem;
    - imagem de outro site.

  Com erros, a exportação para e aparece "Exportar mesmo assim".

### 6. Biblioteca do projeto
- Carregar imagens ou logótipos (SVG não é aceite).
  - Imagens: reduzidas a 1600 px, JPEG 0,85.
  - Logótipos: reduzidos a 600 px, PNG.
- Fica no projeto de oferta. Cada criativo guarda só o `id` da imagem, não a imagem.
- Máximo de 24 itens; os repetidos são ignorados. Acima de 2,5 MB aparece um aviso de espaço.

### 7. Pré-visualização e exportação
- A mesma composição (`layout.ts`, puro e testado) desenha a pré-visualização e o PNG em canvas (`render.ts`).
- O PNG sai na resolução real do formato.
- O carrossel exporta um ZIP com um PNG por diapositivo.
- "Exportar N (ZIP)" exporta todos os criativos filtrados.
- O ZIP é gerado no browser, sem dependências novas.

### 8. Ligação ao projeto
- O passo **Criativos** do projeto de oferta mostra quantos criativos estão ligados e tem dois botões:
  - "Abrir a fábrica de criativos", que abre com o projeto já escolhido;
  - "Todos os criativos".
- O Estúdio de Criativos ganhou:
  - o filtro de formato 16:9;
  - os filtros de projeto e de modelo;
  - os botões "Fábrica de criativos" e "Exportar N (ZIP)".
- A criação rápida antiga (só texto) continua disponível.

## Ficheiros
- `src/lib/creatives/factory.ts`: briefing, ângulos, composição, variantes, versões, verificação.
- `src/lib/creatives/layout.ts`: composição em operações de desenho.
- `src/lib/creatives/render.ts`: canvas, fontes, imagens, PNG e ZIP.
- `src/lib/creatives/zip.ts`: ZIP sem compressão.
- `src/lib/creatives/anglesClient.ts`: cliente da IA, com estimativa e geração.
- `src/components/creatives/`: `CreativeFactoryPanel.tsx`, `CreativeEditor.tsx`, `CreativeCanvas.tsx`.
- `server/creatives/anglesHandler.ts`, mais `api/creatives/angles.ts` (Vercel) e o middleware em `vite.config.ts`.
- `server/mining/aiAnalyze.ts`: `callAiJson` reutiliza os fornecedores existentes com outro prompt e esquema; a mineração continua igual.
- Os tipos (`src/types/radar.ts`) só ganharam campos opcionais, por isso os criativos antigos continuam válidos.

## Testes
- `tests/m9Factory.test.ts`:
  - ângulos sem números inventados;
  - variantes e limite;
  - regenerar, versões, repor e duplicar;
  - verificação;
  - **todos os modelos × formatos × 4 estilos dentro da imagem**;
  - texto;
  - ZIP com CRC.
- `tests/m9Angles.test.ts`: sessão, 405, 400, 503, estimativa sem chamar a IA, filtro de testemunhos, números e escassez, limite 429, resposta 502.
- Total: **122 testes**, a passar. Typecheck e build também passam.

## Verificação no browser (dados "TESTE M9", depois repostos)
- Projeto → Criativos → a fábrica abre com o projeto e 8 ângulos do briefing.
- Carregar a imagem e o logótipo funcionou: o logótipo ficou em PNG (7,5 KB) e a imagem em JPEG (34 KB).
- Foram geradas variantes em todos os modelos e formatos, até ao limite de 48.
- "Regenerar só esta" alterou só uma variante.
- Guardaram-se 3 criativos com cerca de 3 KB cada, sem cópia da imagem.
- No editor:
  - o título, a paleta e o zoom funcionaram, e a copy passou a "Escrita por si";
  - "Guardar versão" e "Repor" funcionaram;
  - "Regenerar este" e "Duplicar" funcionaram.
- PNG: exportação a 1080×1080 (cerca de 178 KB).
- ZIP: o carrossel exportou um ZIP; "Exportar 4 (ZIP)" exportou 8 PNG.
- Com "Por escrever" a exportação foi bloqueada; "Exportar mesmo assim" exportou.
- IA sem sessão: aparece a mensagem para iniciar sessão. Não houve nenhuma chamada paga.
- A 375 px nada transborda, nem na fábrica nem no editor. A consola não teve erros.

## Limitações
- O espaço do `localStorage` é limitado. A biblioteca guarda imagens em data URL até a sincronização as passar para o Storage. Por isso há o aviso acima de 2,5 MB e o máximo de 24 itens.
- Imagens de outro site podem bloquear a exportação, porque o browser não deixa exportar um canvas com imagens de outra origem. Aparece uma mensagem clara. Recomenda-se carregar as imagens na biblioteca.
- Um logótipo escuro fica pouco visível em paletas escuras. Nesse caso, escolher a paleta clara ou editorial, ou carregar uma versão clara do logótipo.
- Sem imagens por IA nem vídeo.

## Próximo passo (M9.2, por aprovar)
- Imagens por IA (fotos realistas de produto e de cenário). Precisa que o dono escolha o fornecedor e a chave, configurados só no servidor, e de uma verificação de custo por imagem antes de qualquer chamada.
- Referência de nível visual: os 3 PDFs enviados pelo dono (eBook Natal Lucrativo, Caderno de 15 Receitas, Pack de Etiquetas). As características a seguir:
  - páginas A4 completas;
  - creme, verde-escuro, dourado e vermelho;
  - títulos com serifa;
  - caixa de objetivo e passos numerados;
  - cartões de alerta e tabelas;
  - fotos realistas.
- A M9.1 já usa a paleta e a estrutura editorial. As fotos dependem da M9.2. Os eBooks completos ficam para a M10.

## Preview
- https://ofensiva-lab-radar-6q3uetz8r-crissuboy-9102s-projects.vercel.app (commit `b5a9401`, branch `m9-fabrica-criativos`). Sem sessão, `/api/creatives/angles` responde 401.
