# FKMAN — Gestão de Manutenção Condominial

Sistema **100% proprietário e self-hosted** para operação interna de manutenção predial em condomínio residencial brasileiro, construído do zero em **Next.js (App Router) + React + TypeScript + Tailwind CSS v4 + Prisma 6 + PostgreSQL 16 + Docker**.

> **Licença:** Software proprietário (`Todos os direitos reservados`), conforme [LICENSE](./LICENSE). **Zero dependências GPL ou AGPL.** Todas as dependências diretas utilizam licenças permissivas (MIT, Apache-2.0, ISC, BSD, PostgreSQL). Como transitivas não modificadas (compatíveis com uso proprietário), constam apenas `@img/sharp-libvips-*` (`LGPL-3.0-or-later`, dependência opcional do Next.js desativada por `images.unoptimized: true`) e `lightningcss` / `axe-core` (`MPL-2.0`, utilizadas apenas em build/lint).

## Funcionalidades do MVP

- **Painel Operacional (`/`)**: faixa de alertas críticos (laudos vencidos, preventivas NBR 5674 atrasadas e OS emergenciais), resumo executivo e filas acionáveis.
- **Chamados com QR Code (`/abrir-chamado` e `/chamados`)**: portal público mobile-first para moradores e visitantes (com pré-seleção do local via `?local=<slug>` e consulta de protocolo `CH-YYYY-NNNN`), triagem interna e **conversão em 1 clique para OS**.
- **Ordens de Serviço (`/ordens-servico` e `/ordens-servico/[id]`)**: controle de status, checklist interativo, responsável interno, prestador terceirizado, custos estimado/real, relato técnico e histórico de auditoria.
- **Manutenções Preventivas — ABNT NBR 5674 (`/preventivas`)**: planos periódicos com checklists padrão, geração de OS preventiva em 1 clique e **recálculo automático da próxima execução** ao concluir a OS.
- **Cofre de Laudos e ARTs (`/laudos`)**: controle de validade (`VENCIDO`, `VENCENDO`, `VIGENTE`) para AVCB/CLCB, RIA de elevadores, PMOC, potabilidade de reservatórios, SPDA, extintores e outros, com upload e download local de PDFs/imagens (limite 10 MB).
- **Locais e Equipamentos (`/locais-ativos`)**: hierarquia predial, cadastro de sistemas críticos e **geração/impressão de Placas de QR Code** em SVG.
- **Equipe e Condomínio (`/equipe`)**: gestão de usuários com RBAC (`SINDICO`, `ZELADOR`, `MANUTENCISTA`, `PORTEIRO`, `CONSELHO`, `MORADOR`) sem limite de usuários e configuração dos dados do condomínio.

## Subida rápida com Docker (100% local / self-hosted)

Requisitos: **Docker** e **Docker Compose**.

```bash
cp .env.example .env
# Edite .env e substitua POSTGRES_PASSWORD e AUTH_SECRET por valores fortes
# (ex.: openssl rand -base64 32). Para carregar os dados de exemplo no 1º start,
# defina RUN_SEED="true" no .env.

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
  schema.prisma        # Modelo de dados PostgreSQL (10 entidades)
  migrations/          # Migrações versionadas
  seed.ts              # Carga inicial idempotente
src/
  app/
    (app)/             # Páginas autenticadas (Painel, Chamados, OS, Preventivas, Laudos, Locais, Equipe)
    abrir-chamado/     # Portal público mobile-first via QR Code
    login/             # Autenticação por e-mail e senha
    api/               # Route Handlers REST
  components/          # AppShell, ModalDialog, FormValidationSync, StatusBadge, QrPlaqueModal
  lib/                 # prisma, auth, domain, uploads, validators, http
  types/               # DTOs TypeScript compartilhados
scripts/
  docker-entrypoint.sh # Executa prisma migrate deploy + servidor standalone
docs/
  ARQUITETURA.md       # Documentação de arquitetura, RBAC e fluxos
```

## Segurança e backup

- Senhas armazenadas com hash `bcrypt` (`bcryptjs`).
- Sessão via JWT HS256 (`jose`) em cookie `HttpOnly` e `SameSite=Lax`.
- Anexos de laudos armazenados fora de `public/` (`UPLOAD_DIR/laudos/`), servidos apenas via endpoint autenticado com `X-Content-Type-Options: nosniff` e validação de caminho/MIME/tamanho.
- Faça backups periódicos do volume `fkman_pgdata` (via `pg_dump`) e do volume `fkman_uploads`.

Para mais detalhes técnicos, consulte [docs/ARQUITETURA.md](./docs/ARQUITETURA.md).
