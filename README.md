# FKMAN — Gestão de Manutenção Condominial

Sistema **100% proprietário e self-hosted** para operação interna de manutenção predial em condomínio residencial brasileiro, construído do zero em **Next.js (App Router) + React + TypeScript + Tailwind CSS v4 + Prisma 6 + PostgreSQL 16 + Docker**.

> **Licença:** Software proprietário (`Todos os direitos reservados`), conforme [LICENSE](./LICENSE). **Zero dependências GPL ou AGPL.** Todas as dependências diretas utilizam licenças permissivas (MIT, Apache-2.0, ISC, BSD, PostgreSQL). Como transitivas não modificadas (compatíveis com uso proprietário), constam apenas `@img/sharp-libvips-*` (`LGPL-3.0-or-later`, dependência opcional do Next.js desativada por `images.unoptimized: true`) e `lightningcss` / `axe-core` (`MPL-2.0`, utilizadas apenas em build/lint).

## Funcionalidades

- **Painel Operacional (`/`)**: faixa de alertas críticos (laudos vencidos, preventivas NBR 5674 atrasadas, OS emergenciais e materiais em reposição), 5 indicadores executivos, seção de materiais críticos e atalho para o relatório de assembleia.
- **Chamados com QR Code e Fotos (`/abrir-chamado` e `/chamados`)**: portal público mobile-first para moradores e visitantes (pré-seleção do local via `?local=<slug>`, consulta de protocolo `CH-YYYY-NNNN` e upload opcional de até 3 fotos JPG/PNG/WebP), triagem interna, galeria de fotos e **conversão em 1 clique para OS** com herança automática das fotos.
- **Ordens de Serviço (`/ordens-servico` e `/ordens-servico/[id]`)**: controle de status, checklist interativo, **evidências fotográficas por etapa (`Antes`/`Durante`/`Depois`)** com lightbox, **baixa de materiais do almoxarifado** (com soma opcional ao `Custo Real`), responsável interno, prestador terceirizado, relato técnico e histórico de auditoria.
- **Almoxarifado Predial (`/estoque`)**: cadastro de peças/insumos com estoque mínimo (`ZERADO`, `BAIXO`, `NORMAL`), movimentações transacionais (`ENTRADA`, `SAIDA_OS`, `SAIDA_MANUAL`, `AJUSTE`) com bloqueio de saldo negativo e alertas automáticos de reposição.
- **Manutenções Preventivas — ABNT NBR 5674 (`/preventivas`)**: planos periódicos com checklists padrão, geração de OS preventiva em 1 clique e **recálculo automático da próxima execução** ao concluir a OS.
- **Cofre de Laudos e ARTs (`/laudos`)**: controle de validade (`VENCIDO`, `VENCENDO`, `VIGENTE`) para AVCB/CLCB, RIA de elevadores, PMOC, potabilidade de reservatórios, SPDA, extintores e outros, com upload e download local de PDFs/imagens (limite 10 MB).
- **Relatório Mensal em PDF para Assembleia (`/relatorios`)**: pré-visualização dos indicadores por competência (`YYYY-MM`) e geração de PDF A4 (`pdf-lib`) com resumo executivo, custos de OS e materiais, laudos, preventivas NBR 5674, estoque crítico e bloco de assinaturas.
- **Notificações E-mail e WhatsApp (`/notificacoes`)**: configuração de SMTP (`nodemailer`) e provedores de WhatsApp (`WEBHOOK`/n8n, `EVOLUTION_API`, `META_CLOUD`) além de link rápido `wa.me`, disparo automático em chamados emergenciais e estoque baixo, verificação de alertas via painel ou cron (`X-Cron-Secret`), histórico auditável e fallback seguro (`SIMULADA`) quando não configurado.
- **Locais e Equipamentos (`/locais-ativos`)**: hierarquia predial, cadastro de sistemas críticos e **geração/impressão de Placas de QR Code** em SVG.
- **Equipe e Condomínio (`/equipe`)**: gestão de usuários com RBAC (`SINDICO`, `ZELADOR`, `MANUTENCISTA`, `PORTEIRO`, `CONSELHO`, `MORADOR`) sem limite de usuários e configuração dos dados do condomínio.

## Subida rápida com Docker (100% local / self-hosted)

Requisitos: **Docker** e **Docker Compose**.

```bash
cp .env.example .env
# Edite .env e substitua POSTGRES_PASSWORD e AUTH_SECRET por valores fortes
# (ex.: openssl rand -base64 32). Para carregar os dados de exemplo no 1º start,
# defina RUN_SEED="true" no .env.
# Opcional: configure SMTP_HOST/PORT/SECURE/USER/PASS/FROM e CRON_SECRET para
# envios reais de e-mail e disparo agendado de alertas.

docker compose up -d --build
```

A aplicação ficará disponível em `http://localhost:3000` (e o PostgreSQL 16 na porta `5432` configurada em `POSTGRES_PORT`). As migrações Prisma são aplicadas automaticamente no startup pelo `scripts/docker-entrypoint.sh`.

> Em produção com HTTPS, ative `COOKIE_SECURE="true"`, ajuste `NEXT_PUBLIC_APP_URL` para a URL pública e coloque um proxy reverso (ex.: Caddy/Nginx/Traefik) à frente da porta `3000`.

## Desenvolvimento local

Requisitos: **Node.js 22+**, **pnpm 12+** e **Docker** (para o banco PostgreSQL).

```bash
cp .env.example .env
pnpm install
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Comandos úteis:
- `pnpm test` — executa testes unitários (Vitest)
- `pnpm lint` — validação ESLint
- `pnpm build` — build de produção (`standalone`)
- `pnpm db:seed` — carga inicial idempotente
- `pnpm db:reset` — recria o banco local (destrutivo)

## Credenciais iniciais de desenvolvimento

> **Atenção:** altere todas as senhas imediatamente em ambiente de produção. Estas contas são criadas apenas quando `pnpm db:seed` (ou `RUN_SEED="true"`) é executado.

| Perfil | E-mail | Senha inicial |
|---|---|---|
| Síndico(a) | `sindico@fkman.local` | `Fkman@2026` |
| Zelador(a) | `zelador@fkman.local` | `Fkman@2026` |
| Manutencista | `manutencao@fkman.local` | `Fkman@2026` |
| Porteiro(a) | `portaria@fkman.local` | `Fkman@2026` |
| Conselho Fiscal | `conselho@fkman.local` | `Fkman@2026` |

## Estrutura principal

```text
prisma/
  schema.prisma        # Modelo de dados PostgreSQL (15 entidades)
  migrations/          # Migrações versionadas
  seed.ts              # Carga inicial idempotente
src/
  app/
    (app)/             # Páginas autenticadas (Painel, Chamados, OS, Almoxarifado, Preventivas, Laudos, Relatórios, Notificações, Locais, Equipe)
    abrir-chamado/     # Portal público mobile-first via QR Code (com envio de até 3 fotos)
    login/             # Autenticação por e-mail e senha
    api/               # Route Handlers REST
  components/          # AppShell, ModalDialog, FormValidationSync, StatusBadge, QrPlaqueModal
  lib/                 # prisma, auth, domain, uploads, validators, http, notifications, relatorio-pdf
  types/               # DTOs TypeScript compartilhados
scripts/
  docker-entrypoint.sh # Executa prisma migrate deploy + servidor standalone
docs/
  ARQUITETURA.md       # Documentação de arquitetura, RBAC e fluxos
```

## Segurança e backup

- Senhas armazenadas com hash `bcrypt` (`bcryptjs`).
- Sessão via JWT HS256 (`jose`) em cookie `HttpOnly` e `SameSite=Lax`.
- Tokens de integração WhatsApp nunca são retornados em texto plano pela API (apenas `whatsappTokenConfigurado`).
- Endpoint de cron `POST /api/notificacoes/verificar-alertas` protegido por RBAC (`SINDICO`/`ZELADOR`) ou cabeçalho `X-Cron-Secret`.
- Anexos de laudos e fotos armazenados fora de `public/` (`UPLOAD_DIR/laudos/` e `UPLOAD_DIR/fotos/`), servidos apenas via endpoint autenticado com `X-Content-Type-Options: nosniff` e validação de caminho/MIME/tamanho.
- Faça backups periódicos do volume `fkman_pgdata` (via `pg_dump`) e do volume `fkman_uploads`.

Para mais detalhes técnicos, consulte [docs/ARQUITETURA.md](./docs/ARQUITETURA.md).
