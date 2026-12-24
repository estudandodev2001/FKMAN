# Arquitetura Técnica — FKMAN

## 1. Visão Geral

O **FKMAN** é uma aplicação web monolítica full-stack em TypeScript projetada para operar em condomínio residencial único, 100% local/self-hosted via Docker, com código proprietário e dependências exclusivamente permissivas.

- **Camada de Interface**: Next.js 16 (App Router) + React 19 + Tailwind CSS v4.
- **Camada de API**: Next.js Route Handlers (`src/app/api/**`) validados com Zod v4.
- **Persistência**: Prisma ORM 6 + PostgreSQL 16.
- **Armazenamento de Documentos**: sistema de arquivos local (`UPLOAD_DIR/laudos/`) montado como volume Docker persistente (`fkman_uploads`).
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

## 3. Regras de Negócio e Fluxos Críticos (`src/lib/domain.ts`)

### 3.1. Status de Laudos e Preventivas
As datas civis (`YYYY-MM-DD`) são gravadas ao meio-dia UTC (`parseDataCivil`) e comparadas no fuso `America/Sao_Paulo`, evitando deslocamento de dia por diferença de fuso horário:
- **Laudo**: `VENCIDO` (`diasRestantes < 0`), `VENCENDO` (`0 <= diasRestantes <= diasAntecedenciaAlerta`), `VIGENTE` (`> diasAntecedenciaAlerta`).
- **Preventiva**: `ATRASADA` (`diasRestantes < 0`), `PROXIMA` (`0 <= diasRestantes <= 7`), `EM_DIA` (`> 7`).

### 3.2. Ciclo Chamado → OS → Preventiva
- **Abertura via QR Code** (`POST /api/public/chamados`): não exige login, gera `CH-YYYY-NNNN` em transação e expõe apenas consulta limitada por protocolo (`GET /api/public/chamados?protocolo=...`) sem vazar dados pessoais de terceiros.
- **Conversão 1-clique** (`POST /api/chamados/[id]/converter-os`): cria `OrdemServico` + primeiro evento de `HistoricoOS` e marca o `Chamado` como `CONVERTIDO_OS` na mesma transação.
- **Geração de OS Preventiva** (`POST /api/preventivas/[id]/gerar-os`): copia `checklistPadrao` para `ItemChecklistOS` em transação.
- **Conclusão de OS** (`PATCH /api/ordens-servico/[id]` com `status: "CONCLUIDA"`): preenche `concluidaEm`, conclui o `Chamado` de origem (se houver) e **recalcula automaticamente** `PlanoPreventivo.ultimaExecucao` e `proximaExecucao = hoje + periodicidadeDias`.

## 4. Matriz de Permissões (RBAC)

| Ação | Síndico | Zelador | Manutencista | Porteiro | Conselho | Morador |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Consultar painel, chamados, OS, preventivas, laudos e locais | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Abrir chamado interno | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| Triagem de chamados e conversão em OS | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Criar/editar OS e marcar checklist | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| Gerenciar preventivas, laudos/anexos, locais e equipamentos | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Gerenciar equipe (exceto promover/alterar Síndico) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Gerenciar contas Síndico e editar dados do condomínio | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |

> Regra de integridade: o sistema impede desativar ou rebaixar o último usuário `SINDICO` ativo.

## 5. Segurança de Arquivos e Sessão

- Uploads aceitam apenas `PDF`, `PNG`, `JPG/JPEG` e `WebP`, até `10 MB`.
- O nome armazenado em disco é um UUID aleatório; o nome original sanitizado é devolvido apenas no header `Content-Disposition: attachment`.
- Leituras e exclusões validam `path.resolve` dentro do diretório `UPLOAD_DIR/laudos/`, prevenindo path traversal.
- Downloads são sempre autenticados (`requireSession()`) com `X-Content-Type-Options: nosniff`.
- O endpoint `GET /api/auth/me` e `getSession()` consultam o banco para confirmar que o usuário permanece `ativo` e refletir alterações imediatas de papel.

## 6. Evoluções Recomendadas (Pós-MVP)

1. Notificações automáticas por e-mail/WhatsApp para laudos próximos do vencimento e chamados emergenciais.
2. Upload de fotos de evidência (antes/depois) diretamente nos chamados e nas ordens de serviço.
3. Controle de almoxarifado predial (peças/insumos com estoque mínimo) e cotações de fornecedores.
4. Relatório executivo mensal em PDF para prestação de contas em Assembleia.
5. Suporte a múltiplos condomínios caso o sistema evolua para gestão por administradora.
