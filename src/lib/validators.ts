import { z } from "zod";

const emptyToUndefined = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((val) => (val === "" || val === null ? undefined : val), schema.optional());

export const loginSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  senha: z.string().min(1, "Informe sua senha."),
});

export const chamadoPublicoSchema = z.object({
  titulo: z.string().trim().min(4, "Descreva um título com pelo menos 4 caracteres.").max(140),
  descricao: z.string().trim().min(10, "Descreva o problema com pelo menos 10 caracteres.").max(2000),
  prioridade: z.enum(["EMERGENCIAL", "ALTA", "MEDIA", "BAIXA"]).default("MEDIA"),
  solicitanteNome: z.string().trim().min(2, "Informe seu nome.").max(100),
  solicitanteUnidade: emptyToUndefined(z.string().trim().max(60)),
  solicitanteContato: emptyToUndefined(z.string().trim().max(80)),
  localId: emptyToUndefined(z.string().trim().min(1)),
  equipamentoId: emptyToUndefined(z.string().trim().min(1)),
});

export const chamadoInternoSchema = chamadoPublicoSchema.extend({
  origem: z.enum(["QR_CODE", "PORTAL_INTERNO", "PORTARIA", "RONDA_ZELADOR"]).default("PORTAL_INTERNO"),
});

export const chamadoUpdateSchema = z.object({
  status: z.enum(["ABERTO", "EM_TRIAGEM", "CONVERTIDO_OS", "CONCLUIDO", "REJEITADO"]).optional(),
  prioridade: z.enum(["EMERGENCIAL", "ALTA", "MEDIA", "BAIXA"]).optional(),
  motivoRejeicao: emptyToUndefined(z.string().trim().max(500)),
  localId: emptyToUndefined(z.string().trim().min(1)),
  equipamentoId: emptyToUndefined(z.string().trim().min(1)),
});

export const converterChamadoOSSchema = z.object({
  titulo: emptyToUndefined(z.string().trim().min(4).max(160)),
  descricao: emptyToUndefined(z.string().trim().min(5).max(3000)),
  tipo: z.enum(["CORRETIVA", "PREVENTIVA", "MELHORIA", "REFORMA_NBR16280"]).default("CORRETIVA"),
  prioridade: z.enum(["EMERGENCIAL", "ALTA", "MEDIA", "BAIXA"]).optional(),
  responsavelId: emptyToUndefined(z.string().trim().min(1)),
  fornecedorExterno: emptyToUndefined(z.string().trim().max(140)),
  prazoLimite: emptyToUndefined(z.string().trim().min(1)),
  custoEstimado: emptyToUndefined(z.coerce.number().min(0).max(9_999_999)),
});

export const ordemServicoCreateSchema = z.object({
  titulo: z.string().trim().min(4, "Informe o título da OS.").max(160),
  descricao: z.string().trim().min(5, "Descreva o serviço a executar.").max(3000),
  tipo: z.enum(["CORRETIVA", "PREVENTIVA", "MELHORIA", "REFORMA_NBR16280"]).default("CORRETIVA"),
  prioridade: z.enum(["EMERGENCIAL", "ALTA", "MEDIA", "BAIXA"]).default("MEDIA"),
  localId: emptyToUndefined(z.string().trim().min(1)),
  equipamentoId: emptyToUndefined(z.string().trim().min(1)),
  responsavelId: emptyToUndefined(z.string().trim().min(1)),
  fornecedorExterno: emptyToUndefined(z.string().trim().max(140)),
  prazoLimite: emptyToUndefined(z.string().trim().min(1)),
  custoEstimado: emptyToUndefined(z.coerce.number().min(0).max(9_999_999)),
  checklist: z.array(z.string().trim().min(1).max(300)).optional(),
});

export const ordemServicoUpdateSchema = z.object({
  titulo: z.string().trim().min(4).max(160).optional(),
  descricao: z.string().trim().min(5).max(3000).optional(),
  status: z.enum(["ABERTA", "EM_ANDAMENTO", "AGUARDANDO_PECA_ORCAMENTO", "CONCLUIDA", "CANCELADA"]).optional(),
  prioridade: z.enum(["EMERGENCIAL", "ALTA", "MEDIA", "BAIXA"]).optional(),
  responsavelId: z.preprocess((v) => (v === "" ? null : v), z.string().nullable().optional()),
  fornecedorExterno: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(140).nullable().optional()),
  prazoLimite: z.preprocess((v) => (v === "" ? null : v), z.string().nullable().optional()),
  custoEstimado: z.preprocess((v) => (v === "" || v === null ? null : v), z.coerce.number().min(0).max(9_999_999).nullable().optional()),
  custoReal: z.preprocess((v) => (v === "" || v === null ? null : v), z.coerce.number().min(0).max(9_999_999).nullable().optional()),
  relatoExecucao: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(3000).nullable().optional()),
  comentarioHistorico: emptyToUndefined(z.string().trim().max(500)),
});

export const checklistItemUpdateSchema = z.object({
  concluido: z.boolean().optional(),
  observacao: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(400).nullable().optional()),
});

export const preventivaCreateSchema = z.object({
  titulo: z.string().trim().min(4, "Informe o título do plano.").max(160),
  normaReferencia: emptyToUndefined(z.string().trim().max(100)),
  categoria: z.enum([
    "ELEVADORES",
    "HIDRAULICA_BOMBAS",
    "ELETRICA_GERADOR",
    "INCENDIO_AVCB",
    "SPDA",
    "CLIMATIZACAO_PMOC",
    "PISCINA_LAZER",
    "SEGURANCA_ACESSO",
    "ESTRUTURAL_FACHADA",
    "AREAS_COMUNS",
  ]),
  descricao: emptyToUndefined(z.string().trim().max(2000)),
  periodicidadeDias: z.coerce.number().int().min(1, "A periodicidade deve ser de pelo menos 1 dia.").max(3650),
  responsavelTipo: z.enum(["EQUIPE_INTERNA", "TERCEIRIZADA"]).default("TERCEIRIZADA"),
  fornecedorSugerido: emptyToUndefined(z.string().trim().max(140)),
  exigeArtLaudo: z.boolean().default(false),
  checklistPadrao: z.array(z.string().trim().min(2).max(300)).min(1, "Inclua ao menos um item no checklist."),
  proximaExecucao: z.string().trim().min(1, "Informe a próxima data de execução."),
  localId: emptyToUndefined(z.string().trim().min(1)),
  equipamentoId: emptyToUndefined(z.string().trim().min(1)),
});

export const preventivaUpdateSchema = preventivaCreateSchema.partial().extend({
  ativo: z.boolean().optional(),
});

export const laudoCreateSchema = z.object({
  titulo: z.string().trim().min(4, "Informe o título do laudo.").max(160),
  tipo: z.enum([
    "AVCB_CLCB",
    "RIA_ELEVADOR",
    "PMOC",
    "POTABILIDADE_RESERVATORIO",
    "SPDA",
    "EXTINTORES_INCENDIO",
    "DEDETIZACAO",
    "TERMOGRAFIA_NR10",
    "ART_REFORMA_NBR16280",
    "SEGURO_PREDIAL",
    "OUTRO",
  ]),
  numeroDocumento: emptyToUndefined(z.string().trim().max(80)),
  orgaoEmissorOuEmpresa: emptyToUndefined(z.string().trim().max(140)),
  responsavelTecnico: emptyToUndefined(z.string().trim().max(140)),
  dataEmissao: z.string().trim().min(1, "Informe a data de emissão."),
  dataValidade: z.string().trim().min(1, "Informe a data de validade."),
  diasAntecedenciaAlerta: z.coerce.number().int().min(1).max(365).default(30),
  observacoes: emptyToUndefined(z.string().trim().max(2000)),
  localId: emptyToUndefined(z.string().trim().min(1)),
  equipamentoId: emptyToUndefined(z.string().trim().min(1)),
});

export const laudoUpdateSchema = laudoCreateSchema.partial();

export const localCreateSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do local.").max(120),
  codigo: z.string().trim().min(2, "Informe o código único.").max(32),
  tipo: z.enum([
    "CONDOMINIO",
    "BLOCO_TORRE",
    "AREA_COMUM",
    "CASA_MAQUINAS",
    "GARAGEM",
    "COBERTURA",
    "PORTARIA",
    "UNIDADE",
  ]),
  qrSlug: emptyToUndefined(z.string().trim().min(2).max(60)),
  parentId: emptyToUndefined(z.string().trim().min(1)),
  descricao: emptyToUndefined(z.string().trim().max(500)),
  ativo: z.boolean().default(true),
});

export const localUpdateSchema = localCreateSchema.partial();

export const equipamentoCreateSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do equipamento.").max(140),
  codigo: z.string().trim().min(2, "Informe o código patrimonial.").max(40),
  categoria: z.enum([
    "ELEVADORES",
    "HIDRAULICA_BOMBAS",
    "ELETRICA_GERADOR",
    "INCENDIO_AVCB",
    "SPDA",
    "CLIMATIZACAO_PMOC",
    "PISCINA_LAZER",
    "SEGURANCA_ACESSO",
    "ESTRUTURAL_FACHADA",
    "AREAS_COMUNS",
  ]),
  fabricante: emptyToUndefined(z.string().trim().max(100)),
  modelo: emptyToUndefined(z.string().trim().max(100)),
  numeroSerie: emptyToUndefined(z.string().trim().max(100)),
  status: z.enum(["OPERACIONAL", "EM_MANUTENCAO", "INOPERANTE", "DESATIVADO"]).default("OPERACIONAL"),
  criticidade: z.enum(["CRITICA", "ALTA", "MEDIA", "BAIXA"]).default("MEDIA"),
  dataInstalacao: emptyToUndefined(z.string().trim().min(1)),
  garantiaAte: emptyToUndefined(z.string().trim().min(1)),
  fornecedorNome: emptyToUndefined(z.string().trim().max(140)),
  fornecedorTelefone: emptyToUndefined(z.string().trim().max(60)),
  observacoes: emptyToUndefined(z.string().trim().max(1500)),
  localId: z.string().trim().min(1, "Selecione o local do equipamento."),
});

export const equipamentoUpdateSchema = equipamentoCreateSchema.partial();

export const usuarioCreateSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome.").max(120),
  email: z.string().trim().email("Informe um e-mail válido."),
  senha: z.string().min(8, "A senha deve ter ao menos 8 caracteres.").max(100),
  papel: z.enum(["SINDICO", "ZELADOR", "MANUTENCISTA", "PORTEIRO", "CONSELHO", "MORADOR"]),
  unidade: emptyToUndefined(z.string().trim().max(60)),
  telefone: emptyToUndefined(z.string().trim().max(40)),
  ativo: z.boolean().default(true),
});

export const usuarioUpdateSchema = z.object({
  nome: z.string().trim().min(2).max(120).optional(),
  papel: z.enum(["SINDICO", "ZELADOR", "MANUTENCISTA", "PORTEIRO", "CONSELHO", "MORADOR"]).optional(),
  unidade: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(60).nullable().optional()),
  telefone: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(40).nullable().optional()),
  ativo: z.boolean().optional(),
  novaSenha: emptyToUndefined(z.string().min(8, "A nova senha deve ter ao menos 8 caracteres.").max(100)),
});

export const condominioUpdateSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do condomínio.").max(140),
  cnpj: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(30).nullable().optional()),
  endereco: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(220).nullable().optional()),
  cidade: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(100).nullable().optional()),
  estado: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(4).nullable().optional()),
  unidadesTotal: z.coerce.number().int().min(0).max(10000),
  blocosResumo: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(120).nullable().optional()),
  sindicoNome: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(120).nullable().optional()),
  zeladorNome: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(120).nullable().optional()),
  telefonePlantao: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(40).nullable().optional()),
});

export function getFirstZodError(error: z.ZodError): string {
  return error.issues[0]?.message || "Dados inválidos.";
}

export const itemEstoqueCreateSchema = z.object({
  codigo: z.string().trim().min(2, "Informe o código do item.").max(32),
  nome: z.string().trim().min(2, "Informe o nome do material.").max(140),
  categoria: z
    .enum([
      "ELEVADORES",
      "HIDRAULICA_BOMBAS",
      "ELETRICA_GERADOR",
      "INCENDIO_AVCB",
      "SPDA",
      "CLIMATIZACAO_PMOC",
      "PISCINA_LAZER",
      "SEGURANCA_ACESSO",
      "ESTRUTURAL_FACHADA",
      "AREAS_COMUNS",
    ])
    .default("AREAS_COMUNS"),
  unidadeMedida: z.string().trim().min(1).max(20).default("un"),
  quantidadeAtual: z.coerce.number().min(0, "Quantidade inicial não pode ser negativa.").max(999_999).default(0),
  estoqueMinimo: z.coerce.number().min(0, "Estoque mínimo não pode ser negativo.").max(999_999).default(0),
  custoUnitario: emptyToUndefined(z.coerce.number().min(0).max(9_999_999)),
  localizacao: emptyToUndefined(z.string().trim().max(100)),
  fornecedorNome: emptyToUndefined(z.string().trim().max(140)),
  ativo: z.boolean().default(true),
});

export const itemEstoqueUpdateSchema = itemEstoqueCreateSchema.partial();

export const movimentacaoEstoqueSchema = z.object({
  tipo: z.enum(["ENTRADA", "SAIDA_OS", "SAIDA_MANUAL", "AJUSTE"]),
  quantidade: z.coerce.number().min(0, "Informe uma quantidade válida.").max(999_999),
  custoTotal: emptyToUndefined(z.coerce.number().min(0).max(9_999_999)),
  observacao: emptyToUndefined(z.string().trim().max(400)),
  ordemServicoId: emptyToUndefined(z.string().trim().min(1)),
  somarNoCustoOS: z.boolean().default(false),
});

export const configNotificacaoUpdateSchema = z.object({
  emailAtivo: z.boolean().optional(),
  emailDestinatarios: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(500).nullable().optional()),
  whatsappAtivo: z.boolean().optional(),
  whatsappProvedor: z.enum(["WEBHOOK", "EVOLUTION_API", "META_CLOUD"]).optional(),
  whatsappWebhookUrl: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(500).nullable().optional()),
  whatsappApiToken: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(500).nullable().optional()),
  limparWhatsappToken: z.boolean().optional(),
  whatsappInstancia: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(120).nullable().optional()),
  whatsappDestinatarios: z.preprocess((v) => (v === "" ? null : v), z.string().trim().max(500).nullable().optional()),
  notificarChamadoEmerg: z.boolean().optional(),
  notificarLaudoVencendo: z.boolean().optional(),
  notificarPreventivaAtras: z.boolean().optional(),
  notificarEstoqueBaixo: z.boolean().optional(),
});

export const testeNotificacaoSchema = z.object({
  canal: z.enum(["EMAIL", "WHATSAPP"]),
});

