# Arquitetura Técnica — FKMAN

## 1. Visão Geral

O **FKMAN** é uma aplicação web monolítica full-stack em TypeScript projetada para operar em condomínio residencial único, 100% local/self-hosted via Docker, com código proprietário e dependências exclusivamente permissivas.

- **Camada de Interface**: Next.js 16 (App Router) + React 19 + Tailwind CSS v4.
- **Camada de API**: Next.js Route Handlers (`src/app/api/**`) validados com Zod v4.
- **Persistência**: Prisma ORM 6 + PostgreSQL 16.
- **Armazenamento de Documentos e Fotos**: sistema de arquivos local (`UPLOAD_DIR/laudos/` e `UPLOAD_DIR/fotos/`) montado como volume Docker persistente (`fkman_uploads`).
- **Autenticação**: cookie de sessão `fkman_session` (`HttpOnly`, `SameSite=Lax`, `Secure` configurável via `COOKIE_SECURE`) contendo JWT HS256 assinado com `AUTH_SECRET`.

## 2. Modelo de Dados (`prisma/schema.prisma`)

1. **`Condominio`**: dados institucionais do condomínio único (nome, CNPJ, endereço, unidades, síndico, zelador e telefone de plantão).
2. **`Usuario`**: contas de acesso com `PapelUsuario` (`SINDICO`, `ZELADOR`, `MANUTENCISTA`, `PORTEIRO`, `CONSELHO`, `MORADOR`) e hash `bcrypt`.
3. **`AreaLocal`**: hierarquia autorreferenciada (`parentId`) de locais/áreas comuns, com `codigo` e `qrSlug` únicos para geração de placas QR Code.
4. **`Equipamento`**: inventário dos sistemas prediais críticos vinculado obrigatoriamente a uma `AreaLocal`, com `categoria`, `criticidade`, `status` e dados do mantenedor.
5. **`Chamado`**: ocorrências abertas via QR Code, portaria, ronda ou portal interno, com protocolo sequencial anual (`CH-YYYY-NNNN`) e vínculo opcional 1:1 com `OrdemServico`.
6. **`OrdemServico`**: execução técnica (`OS-YYYY-NNNN`) com tipos (`CORRETIVA`, `PREVENTIVA`, `MELHORIA`, `REFORMA_NBR16280`), custos (`Decimal(12,2)`), prazo, fornecedor externo, relato, `ItemChecklistOS` e `HistoricoOS`.
7. **`PlanoPreventivo`**: planos recorrentes (ex.: ABNT NBR 5674, PMOC, SPDA, RIA) com periodicidade em dias, `checklistPadrao` em JSON, indicação `exigeArtLaudo`, `ultimaExecucao` e `proximaExecucao`.
8. **`LaudoCertificado`**: controle de validade de documentos legais com janela configurável (`diasAntecedenciaAlerta`) e metadados do anexo local (`arquivoNome`, `arquivoCaminho`, `arquivoMime`).
9. **`FotoEvidencia`**: evidências fotográficas vinculadas a `Chamado` e/ou `OrdemServico`, classificadas por `EtapaFoto` (`ABERTURA`, `ANTES`, `DURANTE`, `DEPOIS`), armazenadas fora de `public/`.
10. **`ItemEstoque`**: cadastro de peças e insumos do almoxarifado predial (`codigo`, `unidadeMedida`, `quantidadeAtual`, `estoqueMinimo`, `custoUnitario`, `localizacao`).
11. **`MovimentacaoEstoque`**: razão auditável de entradas/saídas/ajustes (`ENTRADA`, `SAIDA_OS`, `SAIDA_MANUAL`, `AJUSTE`) com `saldoApos`, `custoTotal` e vínculo opcional com `OrdemServico`.
12. **`ConfiguracaoNotificacao`**: configuração única de canais E-mail (SMTP) e WhatsApp (`WEBHOOK`, `EVOLUTION_API`, `META_CLOUD`) e flags de eventos automáticos.
13. **`LogNotificacao`**: trilha de auditoria dos disparos (`EMAIL`/`WHATSAPP`, `ENVIADA`/`SIMULADA`/`FALHA`, assunto, mensagem e erro).

## 3. Regras de Negócio e Fluxos Críticos (`src/lib/domain.ts`)

### 3.1. Status Calculados
As datas civis (`YYYY-MM-DD`) são gravadas ao meio-dia UTC (`parseDataCivil`) e comparadas no fuso `America/Sao_Paulo`, evitando deslocamento de dia por diferença de fuso horário:
- **Laudo**: `VENCIDO` (`diasRestantes < 0`), `VENCENDO` (`0 <= diasRestantes <= diasAntecedenciaAlerta`), `VIGENTE` (`> diasAntecedenciaAlerta`).
- **Preventiva**: `ATRASADA` (`diasRestantes < 0`), `PROXIMA` (`0 <= diasRestantes <= 7`), `EM_DIA` (`> 7`).
- **Almoxarifado**: `ZERADO` (`quantidadeAtual <= 0`), `BAIXO` (`0 < quantidadeAtual <= estoqueMinimo`), `NORMAL` (`> estoqueMinimo`).

### 3.2. Ciclo Chamado → OS → Preventiva → Fotos → Estoque
- **Abertura via QR Code** (`POST /api/public/chamados`): não exige login, aceita JSON ou `multipart/form-data` com até **3 fotos**, gera `CH-YYYY-NNNN` em transação, dispara alerta `CHAMADO_EMERGENCIAL` quando aplicável e expõe consulta limitada por protocolo (`GET /api/public/chamados?protocolo=...`).
- **Conversão 1-clique** (`POST /api/chamados/[id]/converter-os`): cria `OrdemServico` + primeiro evento de `HistoricoOS`, **herda as fotos** do chamado (`fotoEvidencia.updateMany`) e marca o `Chamado` como `CONVERTIDO_OS` na mesma transação.
- **Evidências na OS** (`POST /api/ordens-servico/[id]/fotos`): armazena JPEG/PNG/WebP (máx. 8 MB) com `etapa` (`ANTES`/`DURANTE`/`DEPOIS`) e grava evento em `HistoricoOS`.
- **Movimentação de Estoque** (`POST /api/estoque/[id]/movimentacoes`): executada em transação; impede saldo negativo (`400`), calcula custo total opcionalmente, permite somar no `OrdemServico.custoReal` (`somarNoCustoOS`), grava `HistoricoOS` e dispara alerta `ESTOQUE_BAIXO` se o saldo cruzar para `BAIXO`/`ZERADO`.
- **Geração de OS Preventiva** (`POST /api/preventivas/[id]/gerar-os`): copia `checklistPadrao` para `ItemChecklistOS` em transação.
- **Conclusão de OS** (`PATCH /api/ordens-servico/[id]` com `status: "CONCLUIDA"`): preenche `concluidaEm`, conclui o `Chamado` de origem (se houver) e **recalcula automaticamente** `PlanoPreventivo.ultimaExecucao` e `proximaExecucao = hoje + periodicidadeDias`.

### 3.3. Notificações e Relatório Mensal em PDF
- **Notificações** (`src/lib/notifications.ts`): usa `nodemailer` (SMTP via `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) e integração HTTP com timeout de 8 s para WhatsApp (`WEBHOOK`, `EVOLUTION_API`, `META_CLOUD`). Quando não configurado, registra `SIMULADA` em `LogNotificacao`. `POST /api/notificacoes/verificar-alertas` aceita sessão `SINDICO`/`ZELADOR` ou header `X-Cron-Secret`.
- **Relatório de Assembleia** (`src/lib/relatorio-pdf.ts`): agrega dados da competência `YYYY-MM` em `America/Sao_Paulo` (`parseCompetenciaMes`) e gera PDF A4 com `pdf-lib`, passando todo texto por `toWinAnsiSafe()` para preservar acentuação pt-BR e normalizar símbolos fora de WinAnsi (`CO₂`, `m³`, `→`).

## 4. Matriz de Permissões (RBAC)

| Ação | Síndico | Zelador | Manutencista | Porteiro | Conselho | Morador |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Consultar painel, chamados, OS, almoxarifado, preventivas, laudos, relatórios e locais | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Abrir chamado interno / anexar fotos em chamado | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| Triagem de chamados e conversão em OS | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Criar/editar OS, marcar checklist, anexar fotos e baixar material do estoque | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Gerenciar preventivas, laudos/anexos, itens do estoque, locais e equipamentos | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Gerenciar equipe (exceto promover/alterar Síndico) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Configurar canais de notificação (`PATCH /api/notificacoes`) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Gerenciar contas Síndico e editar dados do condomínio | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

> Regras de integridade: o sistema impede desativar ou rebaixar o último usuário `SINDICO` ativo; `DELETE /api/fotos/[id]` permite exclusão apenas por `SINDICO`/`ZELADOR` ou pelo autor do envio.

## 5. Segurança de Arquivos, Segredos e Sessão

- Uploads de laudos aceitam `PDF`, `PNG`, `JPG/JPEG` e `WebP` até `10 MB` (`UPLOAD_DIR/laudos/`).
- Uploads de fotos aceitam `PNG`, `JPG/JPEG` e `WebP` até `8 MB` (`UPLOAD_DIR/fotos/`).
- O nome armazenado em disco é um UUID aleatório; leituras e exclusões validam `path.resolve` dentro do diretório permitido, prevenindo path traversal.
- Downloads e imagens são sempre autenticados (`requireSession()`) com `X-Content-Type-Options: nosniff`.
- `GET /api/notificacoes` nunca devolve `whatsappApiToken` em texto plano — apenas o booleano `whatsappTokenConfigurado`.
- O endpoint `GET /api/auth/me` e `getSession()` consultam o banco para confirmar que o usuário permanece `ativo` e refletir alterações imediatas de papel.

## 6. Próximas Evoluções Sugeridas

1. Cotações comparativas e ordens de compra vinculadas aos itens críticos do almoxarifado.
2. Envio automático do relatório mensal em PDF como anexo no e-mail do resumo agendado.
3. Suporte a múltiplos condomínios caso o sistema evolua para gestão por administradora.
