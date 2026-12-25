import type {
  CategoriaSistema,
  NivelCriticidade,
  OrigemChamado,
  PapelUsuario,
  Prioridade,
  ResponsavelTipo,
  StatusChamado,
  StatusEquipamento,
  StatusOS,
  TipoLaudo,
  TipoLocal,
  TipoOS,
} from "@prisma/client";
import type { StatusLaudoCalculado, StatusPreventivaCalculado } from "@/lib/domain";

export interface CondominioDTO {
  id: string;
  nome: string;
  cnpj: string | null;
  endereco: string | null;
  cidade: string | null;
  estado: string | null;
  unidadesTotal: number;
  blocosResumo: string | null;
  sindicoNome: string | null;
  zeladorNome: string | null;
  telefonePlantao: string | null;
}

export interface UsuarioDTO {
  id: string;
  nome: string;
  email: string;
  papel: PapelUsuario;
  unidade: string | null;
  telefone: string | null;
  ativo: boolean;
  createdAt?: string;
}

export interface LocalDTO {
  id: string;
  nome: string;
  codigo: string;
  tipo: TipoLocal;
  qrSlug: string;
  parentId?: string | null;
  parent?: { id: string; nome: string } | null;
  descricao?: string | null;
  ativo: boolean;
  _count?: { equipamentos: number; chamados: number; ordens: number };
}

export interface EquipamentoDTO {
  id: string;
  nome: string;
  codigo: string;
  categoria: CategoriaSistema;
  fabricante?: string | null;
  modelo?: string | null;
  numeroSerie?: string | null;
  status: StatusEquipamento;
  criticidade: NivelCriticidade;
  dataInstalacao?: string | null;
  garantiaAte?: string | null;
  fornecedorNome?: string | null;
  fornecedorTelefone?: string | null;
  observacoes?: string | null;
  localId: string;
  local: { id: string; nome: string; codigo: string };
  _count?: { ordens: number; preventivas: number; laudos: number };
}

export type EtapaFotoType = "ABERTURA" | "ANTES" | "DURANTE" | "DEPOIS";

export interface FotoEvidenciaDTO {
  id: string;
  etapa: EtapaFotoType;
  legenda: string | null;
  arquivoNome: string;
  arquivoMime: string;
  tamanhoBytes: number;
  enviadoPorNome: string;
  createdAt: string;
}

export interface ItemEstoqueDTO {
  id: string;
  codigo: string;
  nome: string;
  categoria: CategoriaSistema;
  unidadeMedida: string;
  quantidadeAtual: number;
  estoqueMinimo: number;
  custoUnitario: number | null;
  localizacao: string | null;
  fornecedorNome: string | null;
  ativo: boolean;
  statusEstoque: "ZERADO" | "BAIXO" | "NORMAL";
  _count?: { movimentacoes: number };
}

export interface MovimentacaoEstoqueDTO {
  id: string;
  itemId: string;
  tipo: "ENTRADA" | "SAIDA_OS" | "SAIDA_MANUAL" | "AJUSTE";
  quantidade: number;
  saldoApos: number;
  custoTotal: number | null;
  observacao: string | null;
  ordemServicoId: string | null;
  responsavelNome: string;
  createdAt: string;
  item?: { id: string; codigo: string; nome: string; unidadeMedida: string };
  ordemServico?: { id: string; numero: string; titulo: string } | null;
}

export interface ConfigNotificacaoDTO {
  id: string;
  emailAtivo: boolean;
  emailDestinatarios: string | null;
  whatsappAtivo: boolean;
  whatsappProvedor: "WEBHOOK" | "EVOLUTION_API" | "META_CLOUD";
  whatsappWebhookUrl: string | null;
  whatsappTokenConfigurado: boolean;
  whatsappInstancia: string | null;
  whatsappDestinatarios: string | null;
  notificarChamadoEmerg: boolean;
  notificarLaudoVencendo: boolean;
  notificarPreventivaAtras: boolean;
  notificarEstoqueBaixo: boolean;
  updatedAt: string;
}

export interface LogNotificacaoDTO {
  id: string;
  canal: "EMAIL" | "WHATSAPP";
  evento: string;
  destinatario: string;
  assunto: string;
  mensagem: string;
  status: "ENVIADA" | "SIMULADA" | "FALHA";
  erroDetalhe: string | null;
  createdAt: string;
}

export interface ChamadoDTO {
  id: string;
  protocolo: string;
  titulo: string;
  descricao: string;
  prioridade: Prioridade;
  status: StatusChamado;
  origem: OrigemChamado;
  solicitanteNome: string;
  solicitanteUnidade: string | null;
  solicitanteContato: string | null;
  motivoRejeicao: string | null;
  localId?: string | null;
  equipamentoId?: string | null;
  local: { id: string; nome: string; codigo?: string } | null;
  equipamento: { id: string; nome: string; codigo?: string } | null;
  ordemServico: { id: string; numero: string; status: StatusOS } | null;
  fotos?: FotoEvidenciaDTO[];
  _count?: { fotos: number };
  createdAt: string;
  updatedAt: string;
}

export interface ItemChecklistDTO {
  id: string;
  descricao: string;
  concluido: boolean;
  observacao: string | null;
  ordem: number;
}

export interface HistoricoOSDTO {
  id: string;
  autorNome: string;
  acao: string;
  detalhe: string | null;
  createdAt: string;
}

export interface OrdemServicoDTO {
  id: string;
  numero: string;
  titulo: string;
  descricao: string;
  tipo: TipoOS;
  prioridade: Prioridade;
  status: StatusOS;
  fornecedorExterno: string | null;
  prazoLimite: string | null;
  concluidaEm: string | null;
  custoEstimado: number | null;
  custoReal: number | null;
  relatoExecucao: string | null;
  local: { id: string; nome: string; codigo?: string; qrSlug?: string } | null;
  equipamento: { id: string; nome: string; codigo?: string; categoria?: CategoriaSistema } | null;
  responsavel: { id: string; nome: string; email?: string; papel?: PapelUsuario } | null;
  chamado?: {
    id: string;
    protocolo: string;
    solicitanteNome?: string;
    solicitanteUnidade?: string | null;
    solicitanteContato?: string | null;
    origem?: OrigemChamado;
  } | null;
  planoPreventivo?: {
    id: string;
    titulo: string;
    normaReferencia?: string | null;
    periodicidadeDias?: number;
    proximaExecucao?: string;
    ultimaExecucao?: string | null;
  } | null;
  itensChecklist: ItemChecklistDTO[];
  historico?: HistoricoOSDTO[];
  fotos?: FotoEvidenciaDTO[];
  movimentacoesEstoque?: MovimentacaoEstoqueDTO[];
  createdAt: string;
  updatedAt: string;
}

export interface PreventivaDTO {
  id: string;
  titulo: string;
  normaReferencia: string | null;
  categoria: CategoriaSistema;
  descricao: string | null;
  periodicidadeDias: number;
  responsavelTipo: ResponsavelTipo;
  fornecedorSugerido: string | null;
  exigeArtLaudo: boolean;
  checklistPadrao: string[];
  ultimaExecucao: string | null;
  proximaExecucao: string;
  ativo: boolean;
  status: StatusPreventivaCalculado;
  diasRestantes: number;
  localId: string | null;
  equipamentoId: string | null;
  local: { id: string; nome: string } | null;
  equipamento: { id: string; nome: string; codigo?: string } | null;
  _count?: { ordens: number };
}

export interface LaudoDTO {
  id: string;
  titulo: string;
  tipo: TipoLaudo;
  numeroDocumento: string | null;
  orgaoEmissorOuEmpresa: string | null;
  responsavelTecnico: string | null;
  dataEmissao: string;
  dataValidade: string;
  diasAntecedenciaAlerta: number;
  observacoes: string | null;
  arquivoNome: string | null;
  arquivoMime: string | null;
  status: StatusLaudoCalculado;
  diasRestantes: number;
  localId: string | null;
  equipamentoId: string | null;
  local: { id: string; nome: string } | null;
  equipamento: { id: string; nome: string; codigo?: string } | null;
}
