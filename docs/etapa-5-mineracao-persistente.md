# Etapa 5 — Mineração guardada na conta

**Estado:** implementado na branch `etapa-5-mineracao-persistente`. Sem push, merge nem deploy.
**SQL:** `supabase/migrations/20261204150000_radar_mining.sql`, por correr no projeto.

## O que muda
- **As ofertas mineradas ficam guardadas.** Ficam neste navegador (`radar_mined_offers_v1`) e na conta (`mined_offers`). Inclui:
  - as leituras reais e as de demonstração, cada uma com a sua marca;
  - a separação entre o que foi observado na página e o que a IA interpretou;
  - o estado "guardada em observação".
- **O histórico de análises e pesquisas fica guardado.** Fica em `radar_mining_history_v1` e em `mining_history`, com a data e hora reais (ex.: "Hoje, 11:31").
- **O catálogo e o histórico de exemplo nunca são gravados.** Continuam a vir do código.
- **Restauro noutro dispositivo:** ao entrar na conta, as ofertas e o histórico voltam, pela mesma ordem.

## Segurança do SQL
- A migração é **aditiva**: cria 2 tabelas, não altera nem apaga nada e pode ser corrida mais de uma vez.
- O modelo é o mesmo das outras listas:
  - o registo completo vai em `data` (jsonb), e algumas colunas são extraídas à parte;
  - a coluna `position` guarda a ordem;
  - o RLS usa `owner_id = auth.uid()`;
  - o anon não tem acesso nenhum.
- `mining_history.offer_id` não tem chave estrangeira, de propósito: a entrada do histórico mantém-se se a oferta for removida.

## Antes de o SQL ser corrido
A app funciona normalmente. A sincronização ignora as 2 tabelas que faltam, sem erro, e as ofertas ficam só neste navegador e na cópia de segurança.
Essas linhas não ficam marcadas como enviadas. Depois de correr o SQL, a próxima gravação envia-as automaticamente.

## Testes
- `npm test`: 44 testes. Os 5 novos cobrem:
  - o plano de linhas;
  - o envio;
  - a tolerância a tabelas em falta;
  - o reenvio depois de correr o SQL;
  - o restauro.
- `npm run test:sql`: as 3 migrações são aplicadas e são idempotentes. Inclui RLS para `mined_offers` e `mining_history`: isolamento entre contas, sem inserção em nome de outro utilizador e anon bloqueado.
- `npm run check:remote:sync`, a correr **depois** do SQL: passa a incluir ofertas e histórico no ciclo real migrar → editar → restaurar noutro dispositivo.
