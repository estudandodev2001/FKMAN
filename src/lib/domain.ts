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

export const APP_TIMEZONE = "America/Sao_Paulo";

export type StatusLaudoCalculado = "VENCIDO" | "VENCENDO" | "VIGENTE";
export type StatusPreventivaCalculado = "ATRASADA" | "PROXIMA" | "EM_DIA";

const brDateKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const brDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const brDateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: APP_TIMEZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function toCivilDayNumber(date: Date): number {
  const parts = brDateKeyFormatter.formatToParts(date);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/**
 * Converte uma data civil YYYY-MM-DD para meio-dia UTC, evitando deslocamento
 * de dia ao formatar em America/Sao_Paulo (UTC-3).
 */
export function parseDataCivil(valor: string | Date): Date {
  if (valor instanceof Date) return valor;
  const trimmed = valor.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T12:00:00.000Z`);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Data inválida.");
  }
  return parsed;
}

export function toInputDateString(date: Date | string | null | undefined): string {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "";
  return brDateKeyFormatter.format(d);
}

export function formatarDataBR(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return brDateFormatter.format(d);
}

export function formatarDataHoraBR(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return brDateTimeFormatter.format(d);
}

export function formatarMoedaBRL(valor: number | string | null | undefined): string {
  if (valor === null || valor === undefined || valor === "") return "—";
  const num = typeof valor === "string" ? Number(valor) : valor;
  if (!Number.isFinite(num)) return "—";
  return brlFormatter.format(num);
}

export function calcularStatusLaudo(
  dataValidade: Date | string,
  diasAntecedenciaAlerta = 30,
  referencia: Date = new Date()
): { status: StatusLaudoCalculado; diasRestantes: number } {
  const validade = typeof dataValidade === "string" ? new Date(dataValidade) : dataValidade;
  const diasRestantes = toCivilDayNumber(validade) - toCivilDayNumber(referencia);
  if (diasRestantes < 0) {
    return { status: "VENCIDO", diasRestantes };
  }
  if (diasRestantes <= diasAntecedenciaAlerta) {
    return { status: "VENCENDO", diasRestantes };
  }
  return { status: "VIGENTE", diasRestantes };
}

export function calcularStatusPreventiva(
  proximaExecucao: Date | string,
  referencia: Date = new Date(),
  janelaProximaDias = 7
): { status: StatusPreventivaCalculado; diasRestantes: number } {
  const proxima = typeof proximaExecucao === "string" ? new Date(proximaExecucao) : proximaExecucao;
  const diasRestantes = toCivilDayNumber(proxima) - toCivilDayNumber(referencia);
  if (diasRestantes < 0) {
    return { status: "ATRASADA", diasRestantes };
  }
  if (diasRestantes <= janelaProximaDias) {
    return { status: "PROXIMA", diasRestantes };
  }
  return { status: "EM_DIA", diasRestantes };
}

export function calcularProximaExecucao(dataBase: Date, periodicidadeDias: number): Date {
  const dias = Math.max(1, Math.trunc(periodicidadeDias));
  const baseKey = brDateKeyFormatter.format(dataBase);
  const [y, m, d] = baseKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias, 12, 0, 0));
}

export function podeGerenciarOperacao(papel: PapelUsuario): boolean {
  return papel === "SINDICO" || papel === "ZELADOR";
}

export function podeGerenciarEquipe(papel: PapelUsuario): boolean {
  return papel === "SINDICO" || papel === "ZELADOR";
}

export function podeEditarCondominio(papel: PapelUsuario): boolean {
  return papel === "SINDICO";
}

export function podeExecutarOS(papel: PapelUsuario): boolean {
  return papel === "SINDICO" || papel === "ZELADOR" || papel === "MANUTENCISTA";
}

export function podeCriarChamadoInterno(papel: PapelUsuario): boolean {
  return (
    papel === "SINDICO" ||
    papel === "ZELADOR" ||
    papel === "MANUTENCISTA" ||
    papel === "PORTEIRO" ||
    papel === "MORADOR"
  );
}

export function gerarCodigoSequencial(prefixo: "CH" | "OS", sequencia: number, ano = new Date().getFullYear()): string {
  return `${prefixo}-${ano}-${String(sequencia).padStart(4, "0")}`;
}

export function slugifyQr(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export const LABEL_PAPEL: Record<PapelUsuario, string> = {
  SINDICO: "Síndico(a)",
  ZELADOR: "Zelador(a)",
  MANUTENCISTA: "Manutencista",
  PORTEIRO: "Porteiro(a)",
  CONSELHO: "Conselho Fiscal",
  MORADOR: "Morador(a)",
};

export const LABEL_TIPO_LOCAL: Record<TipoLocal, string> = {
  CONDOMINIO: "Condomínio",
  BLOCO_TORRE: "Bloco / Torre",
  AREA_COMUM: "Área comum",
  CASA_MAQUINAS: "Casa de máquinas",
  GARAGEM: "Garagem",
  COBERTURA: "Cobertura / Barrilete",
  PORTARIA: "Portaria / Acesso",
  UNIDADE: "Unidade",
};

export const LABEL_CATEGORIA: Record<CategoriaSistema, string> = {
  ELEVADORES: "Elevadores",
  HIDRAULICA_BOMBAS: "Hidráulica e bombas",
  ELETRICA_GERADOR: "Elétrica e gerador",
  INCENDIO_AVCB: "Combate a incêndio / AVCB",
  SPDA: "SPDA / Para-raios",
  CLIMATIZACAO_PMOC: "Climatização / PMOC",
  PISCINA_LAZER: "Piscina e lazer",
  SEGURANCA_ACESSO: "Segurança e acesso",
  ESTRUTURAL_FACHADA: "Estrutural e fachada",
  AREAS_COMUNS: "Áreas comuns",
};

export const LABEL_STATUS_EQUIPAMENTO: Record<StatusEquipamento, string> = {
  OPERACIONAL: "Operacional",
  EM_MANUTENCAO: "Em manutenção",
  INOPERANTE: "Inoperante",
  DESATIVADO: "Desativado",
};

export const LABEL_CRITICIDADE: Record<NivelCriticidade, string> = {
  CRITICA: "Crítica",
  ALTA: "Alta",
  MEDIA: "Média",
  BAIXA: "Baixa",
};

export const LABEL_PRIORIDADE: Record<Prioridade, string> = {
  EMERGENCIAL: "Emergencial",
  ALTA: "Alta",
  MEDIA: "Média",
  BAIXA: "Baixa",
};

export const LABEL_STATUS_CHAMADO: Record<StatusChamado, string> = {
  ABERTO: "Aberto",
  EM_TRIAGEM: "Em triagem",
  CONVERTIDO_OS: "Convertido em OS",
  CONCLUIDO: "Concluído",
  REJEITADO: "Rejeitado",
};

export const LABEL_ORIGEM_CHAMADO: Record<OrigemChamado, string> = {
  QR_CODE: "QR Code",
  PORTAL_INTERNO: "Portal interno",
  PORTARIA: "Portaria",
  RONDA_ZELADOR: "Ronda do zelador",
};

export const LABEL_TIPO_OS: Record<TipoOS, string> = {
  CORRETIVA: "Corretiva",
  PREVENTIVA: "Preventiva",
  MELHORIA: "Melhoria",
  REFORMA_NBR16280: "Reforma (NBR 16280)",
};

export const LABEL_STATUS_OS: Record<StatusOS, string> = {
  ABERTA: "Aberta",
  EM_ANDAMENTO: "Em andamento",
  AGUARDANDO_PECA_ORCAMENTO: "Aguardando peça/orçamento",
  CONCLUIDA: "Concluída",
  CANCELADA: "Cancelada",
};

export const LABEL_RESPONSAVEL_TIPO: Record<ResponsavelTipo, string> = {
  EQUIPE_INTERNA: "Equipe interna",
  TERCEIRIZADA: "Terceirizada",
};

export const LABEL_TIPO_LAUDO: Record<TipoLaudo, string> = {
  AVCB_CLCB: "AVCB / CLCB",
  RIA_ELEVADOR: "RIA de Elevador",
  PMOC: "PMOC (Lei 13.589/2018)",
  POTABILIDADE_RESERVATORIO: "Potabilidade / Reservatórios",
  SPDA: "SPDA (NBR 5419)",
  EXTINTORES_INCENDIO: "Extintores e Hidrantes",
  DEDETIZACAO: "Dedetização / Controle de pragas",
  TERMOGRAFIA_NR10: "Termografia / NR-10",
  ART_REFORMA_NBR16280: "ART / RRT Reforma (NBR 16280)",
  SEGURO_PREDIAL: "Seguro Predial",
  OUTRO: "Outro laudo / certificado",
};

export type StatusEstoqueCalculado = "ZERADO" | "BAIXO" | "NORMAL";

export function calcularStatusEstoque(
  quantidadeAtual: number | string,
  estoqueMinimo: number | string
): StatusEstoqueCalculado {
  const qtd = typeof quantidadeAtual === "string" ? Number(quantidadeAtual) : quantidadeAtual;
  const min = typeof estoqueMinimo === "string" ? Number(estoqueMinimo) : estoqueMinimo;
  if (!Number.isFinite(qtd) || qtd <= 0) return "ZERADO";
  if (Number.isFinite(min) && qtd <= min) return "BAIXO";
  return "NORMAL";
}

const MESES_PT_BR = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

/**
 * Converte uma competência YYYY-MM para intervalo UTC correspondente ao mês
 * civil em America/Sao_Paulo (UTC-3 fixo, sem horário de verão).
 */
export function parseCompetenciaMes(mesParam?: string | null): {
  mesKey: string;
  inicio: Date;
  fimExclusivo: Date;
  rotulo: string;
} {
  let ano: number;
  let mes: number; // 1..12

  if (mesParam && /^\d{4}-\d{2}$/.test(mesParam.trim())) {
    const [aStr, mStr] = mesParam.trim().split("-");
    const aNum = Number(aStr);
    const mNum = Number(mStr);
    if (aNum >= 2000 && aNum <= 2100 && mNum >= 1 && mNum <= 12) {
      ano = aNum;
      mes = mNum;
    } else {
      const hojeKey = brDateKeyFormatter.format(new Date());
      [ano, mes] = hojeKey.split("-").map(Number);
    }
  } else {
    const hojeKey = brDateKeyFormatter.format(new Date());
    [ano, mes] = hojeKey.split("-").map(Number);
  }

  const mesKey = `${ano}-${String(mes).padStart(2, "0")}`;
  // 00:00 BRT = 03:00 UTC
  const inicio = new Date(Date.UTC(ano, mes - 1, 1, 3, 0, 0));
  const fimExclusivo = new Date(Date.UTC(ano, mes, 1, 3, 0, 0));
  const rotulo = `${MESES_PT_BR[mes - 1]}/${ano}`;

  return { mesKey, inicio, fimExclusivo, rotulo };
}

export function getCompetenciaAtual(): string {
  return parseCompetenciaMes().mesKey;
}

export const LABEL_ETAPA_FOTO: Record<"ABERTURA" | "ANTES" | "DURANTE" | "DEPOIS", string> = {
  ABERTURA: "Abertura",
  ANTES: "Antes",
  DURANTE: "Durante",
  DEPOIS: "Depois",
};

export const LABEL_TIPO_MOVIMENTACAO: Record<
  "ENTRADA" | "SAIDA_OS" | "SAIDA_MANUAL" | "AJUSTE",
  string
> = {
  ENTRADA: "Entrada / Compra",
  SAIDA_OS: "Saída vinculada a OS",
  SAIDA_MANUAL: "Saída avulsa",
  AJUSTE: "Ajuste de inventário",
};

export const LABEL_CANAL_NOTIFICACAO: Record<"EMAIL" | "WHATSAPP", string> = {
  EMAIL: "E-mail",
  WHATSAPP: "WhatsApp",
};

export const LABEL_STATUS_NOTIFICACAO: Record<"ENVIADA" | "SIMULADA" | "FALHA", string> = {
  ENVIADA: "Enviada",
  SIMULADA: "Simulada",
  FALHA: "Falha",
};

export const LABEL_PROVEDOR_WHATSAPP: Record<string, string> = {
  WEBHOOK: "Webhook genérico / n8n / Zapier",
  EVOLUTION_API: "Evolution API",
  META_CLOUD: "Meta WhatsApp Cloud API",
};

