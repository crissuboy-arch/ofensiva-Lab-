# Configuração de ambiente — RADAR

Este documento descreve onde vive cada credencial do projeto, como configurar o
VS Code localmente e como configurar a Vercel. É só preparação: nenhuma destas
integrações (Supabase, Gemini, OpenAI, Anthropic, OpenRouter, Apify) está
ativa no código. Supabase continua desligado (`VITE_SUPABASE_ENABLED="false"`)
e não há chamadas às APIs de IA.

## 1. Ficheiros de ambiente

| Ficheiro | Conteúdo | Git |
|---|---|---|
| `.env.local` | Configuração local real: Supabase público + chaves privadas de IA/automação | Ignorado |
| `.env.test.local` | Credenciais das duas contas de teste do Supabase (RLS) | Ignorado |
| `.env.example` | Modelo documentado, sem segredos reais | Commitado |

Os três ficheiros já existem na raiz do projeto. `.env.local` e
`.env.test.local` têm valores reais preenchidos onde já tinha configurado
antes; os novos campos (IA/automação, conta de teste B) ficam vazios até si
preencher.

## 2. Onde colocar cada chave no VS Code

1. Abra o projeto no VS Code (`ofensiva-Lab-/` como raiz).
2. No explorador de ficheiros, abra `.env.local` diretamente — não aparece no
   painel do Git porque está no `.gitignore`.
3. Preencha os valores entre aspas, um por linha, por exemplo:
   ```env
   ANTHROPIC_API_KEY="a-sua-chave-aqui"
   ```
4. Para as contas de teste, abra `.env.test.local` e preencha
   `RADAR_TEST_B_EMAIL` / `RADAR_TEST_B_PASSWORD` (a conta A já está
   configurada). Se deixar a palavra-passe em branco, o script
   `npm run check:remote:auth` gera uma e grava-a automaticamente nesse
   ficheiro.
5. Nunca copie um valor de `.env.local` ou `.env.test.local` para
   `.env.example`, para código, para mensagens de commit ou para o terminal
   partilhado (ex.: `cat .env.local` em gravação de ecrã).
6. Opcional: instale a extensão "DotENV" no VS Code para syntax highlighting
   destes ficheiros.

Depois de preencher `.env.local`, reinicie `npm run dev` para o Vite carregar
os novos valores.

## 3. Variáveis — tabela de referência

| Variável | Serviço | Pública/Privada | Onde obter | Ambiente Vercel | Frontend ou backend |
|---|---|---|---|---|---|
| `VITE_SUPABASE_URL` | Supabase | Pública | Painel Supabase → Project Settings → API | Production, Preview, Development | Frontend |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase | Pública (publishable/anon) | Painel Supabase → Project Settings → API | Production, Preview, Development | Frontend |
| `VITE_SUPABASE_ENABLED` | RADAR (flag interna) | Pública | Definida manualmente (`"true"`/`"false"`) | Production, Preview, Development | Frontend |
| `GEMINI_API_KEY` | Google Gemini | **Privada** | Google AI Studio → API keys | Production, Preview, Development | Backend apenas |
| `GEMINI_MODEL` | Google Gemini | Privada (config., não é segredo) | A definir após validação | Production, Preview, Development | Backend apenas |
| `OPENAI_API_KEY` | OpenAI | **Privada** | platform.openai.com → API keys | Production, Preview, Development | Backend apenas |
| `OPENAI_MODEL` | OpenAI | Privada (config.) | A definir após validação | Production, Preview, Development | Backend apenas |
| `ANTHROPIC_API_KEY` | Anthropic (Claude) | **Privada** | console.anthropic.com → API keys | Production, Preview, Development | Backend apenas |
| `ANTHROPIC_MODEL` | Anthropic (Claude) | Privada (config.) | A definir após validação | Production, Preview, Development | Backend apenas |
| `OPENROUTER_API_KEY` | OpenRouter | **Privada** | openrouter.ai → Keys | Production, Preview, Development | Backend apenas |
| `OPENROUTER_MODEL` | OpenRouter | Privada (config.) | A definir após validação | Production, Preview, Development | Backend apenas |
| `APIFY_API_TOKEN` | Apify | **Privada** | console.apify.com → Settings → Integrations | Production, Preview, Development | Backend apenas |
| `RADAR_TEST_A_EMAIL` / `_PASSWORD` | Supabase (conta de teste A) | **Privada** | Criada manualmente em Supabase → Authentication → Users | **Não colocar na Vercel** — só local/CI de testes | Backend (scripts de teste) |
| `RADAR_TEST_B_EMAIL` / `_PASSWORD` | Supabase (conta de teste B) | **Privada** | Idem | **Não colocar na Vercel** — só local/CI de testes | Backend (scripts de teste) |

Nenhuma variável privada tem (nem pode ter) o prefixo `VITE_`: o Vite só
expõe ao bundle do browser as variáveis com esse prefixo. As chaves de
IA/automação e as contas de teste ficam invisíveis ao frontend por
construção.

## 4. Configurar na Vercel

As variáveis de IA/automação são preparação para uma futura integração via
função serverless/Edge Function — ainda não existe esse backend no projeto,
por isso isto só documenta onde colocar cada chave quando for criado.

1. No painel da Vercel, abra o projeto → **Settings → Environment Variables**.
2. Para cada variável da tabela acima (exceto as duas linhas `RADAR_TEST_*`,
   que não vão para a Vercel), adicione:
   - **Key**: o nome exato (ex.: `ANTHROPIC_API_KEY`).
   - **Value**: a chave real.
   - **Environments**: marque Production, Preview e Development, a menos que
     queira valores diferentes por ambiente (ex.: uma chave de teste só em
     Preview/Development).
3. Para as variáveis privadas (todas exceto as três `VITE_SUPABASE_*`), marque
   a opção **Sensitive**, se disponível — isso esconde o valor na interface
   depois de guardado.
4. As variáveis `VITE_*` ficam acessíveis ao bundle do browser depois do
   build na Vercel, exatamente como localmente. Confirme que
   `VITE_SUPABASE_ENABLED` continua `"false"` lá também, até autorizar a
   ativação.
5. Depois de guardar, é preciso um novo deploy para as variáveis entrarem em
   efeito (a Vercel não aplica variáveis a deploys já existentes).

Não é feito nenhum deploy nesta etapa — isto é só a documentação para quando
decidir fazê-lo.

## 5. Regras de segurança (recapitulação)

- Nenhuma chave privada usa o prefixo `VITE_`.
- Nenhuma chave privada chega ao bundle do frontend.
- Nenhum segredo vai para o Git, para logs ou para esta documentação (os
  exemplos acima usam nomes de variável, nunca valores reais).
- `.env.local` e `.env.test.local` estão cobertos pelo `.gitignore`
  (`*.env*`, com excepção explícita de `.env.example`).
- Supabase continua desligado na aplicação (`VITE_SUPABASE_ENABLED="false"`)
  até autorização explícita.
- Nenhuma destas chaves é usada por código nesta etapa — a preparação fica
  pronta para quando cada integração for ativada, uma de cada vez.
