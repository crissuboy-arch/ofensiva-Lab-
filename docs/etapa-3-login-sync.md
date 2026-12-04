# Etapa 3 — Login e gravação na conta

**Estado:** implementado atrás da flag `VITE_SUPABASE_ENABLED`, que continua `false`.
Com a flag desligada, a app é exatamente a de antes: o JS gerado é idêntico ao da Etapa 1.

## Como funciona (com a flag ligada)
1. **Login.** Ecrã no estilo da app, com três opções: entrar, criar conta e link por e-mail.
2. **Decisão após o login** (`src/lib/cloud/sessionFlow.ts`):
   | Situação | O que acontece |
   |---|---|
   | Este navegador já está ligado a esta conta | Continua a sincronizar |
   | A conta tem dados na nuvem e este navegador não | Descarrega uma cópia de segurança do que houver localmente e restaura a conta |
   | Primeira vez da conta, com dados neste navegador | Ecrã de migração, com contagens e avisos: o utilizador escolhe "Copiar" ou "Agora não" |
   | Primeira vez da conta, sem dados | Começa do zero (os exemplos da app passam a ser guardados na conta) |
   | Os dados deste navegador são de **outra** conta | Nunca são copiados para esta: cópia de segurança, limpeza local e depois restauro ou começo do zero |
3. **Migração** (`runInitialMigration`):
   1. Descarrega a cópia de segurança obrigatória (`.json`, verificada com SHA-256).
   2. Envia as imagens para o Storage, sem duplicados.
   3. Envia os registos.
   4. **Relê tudo da nuvem e compara** com o local.
   5. Só então fica `completed` em `migration_runs`.
4. **Gravação dupla.** A app não foi alterada: as escritas no `localStorage` são detetadas e, 2 s depois, enviadas para a nuvem.
   - Só vai o que mudou.
   - Só se apaga na nuvem o que este dispositivo tinha sincronizado e que foi removido localmente.
5. **Indicador.** No canto inferior, à direita da barra lateral, mostra "Guardado na conta", "A guardar…" ou "Erro". O menu tem: guardar agora, descarregar cópia de segurança e terminar sessão.
6. **Recuperação.**
   - Se a nuvem falhar, a app continua local ("Continuar só neste dispositivo").
   - O `localStorage` nunca é apagado com dados que não estejam na nuvem e na cópia de segurança.

## Pendente
- **SQL `supabase/migrations/20261204100000_radar_list_position.sql`**: é aditivo e tem de ser corrido no SQL Editor antes de ligar a flag. Sem ele, a ordem das listas não é reposta no restauro noutro dispositivo.
- **Terminar sessão** mantém os dados no navegador. Num computador partilhado, a próxima conta que entrar não os recebe: são limpos depois da cópia de segurança. Falta uma opção "apagar dados deste navegador ao sair".
- **Recuperação de palavra-passe** ainda não está implementada.

## Testes
- `npm test`: 25 testes unitários (motor, decisões, agendador).
- `npm run test:sql`: esquema, RLS e as duas migrações (idempotentes).
- `npm run check:remote:sync`: integração real com a conta de teste A. Cobre migração, imagens, edição, remoção, reordenação, restauro noutro dispositivo e limpeza.
