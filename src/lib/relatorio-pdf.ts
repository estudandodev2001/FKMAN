import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import {
  calcularStatusEstoque,
  calcularStatusLaudo,
  calcularStatusPreventiva,
  formatarDataBR,
  formatarDataHoraBR,
  formatarMoedaBRL,
  LABEL_STATUS_OS,
  LABEL_TIPO_LAUDO,
  LABEL_TIPO_OS,
  parseCompetenciaMes,
} from "./domain";
import { prisma } from "./prisma";

/**
 * Normaliza texto para o subconjunto WinAnsi suportado pelas fontes padrão do pdf-lib
 * (Helvetica / HelveticaBold), evitando erros de encoding com subscritos, setas ou emojis.
 */
export function toWinAnsiSafe(texto: string | null | undefined): string {
  if (!texto) return "-";
  return String(texto)
    .replace(/[\r\t]+/g, " ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/\u2192/g, "->")
    .replace(/\u2190/g, "<-")
    .replace(/\u2080/g, "0")
    .replace(/\u2081/g, "1")
    .replace(/\u2082/g, "2")
    .replace(/\u2083/g, "3")
    .replace(/\u2084/g, "4")
    .replace(/\u00B2/g, "2")
    .replace(/\u00B3/g, "3")
    .replace(/\u00B7/g, "-")
    .replace(/\u2022/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function truncar(texto: string, max: number): string {
  const safe = toWinAnsiSafe(texto);
  if (safe.length <= max) return safe;
  return `${safe.slice(0, Math.max(0, max - 3))}...`;
}

export async function coletarDadosRelatorioAssembleia(mesParam?: string | null) {
  const competencia = parseCompetenciaMes(mesParam);

  const [condominio, chamadosMes, ordensMes, movimentacoesMes, laudosRaw, preventivasRaw, estoqueRaw] =
    await Promise.all([
      prisma.condominio.findFirst(),
      prisma.chamado.findMany({
        where: { createdAt: { gte: competencia.inicio, lt: competencia.fimExclusivo } },
        select: { id: true, status: true, prioridade: true, origem: true },
      }),
      prisma.ordemServico.findMany({
        where: {
          OR: [
            { createdAt: { gte: competencia.inicio, lt: competencia.fimExclusivo } },
            { concluidaEm: { gte: competencia.inicio, lt: competencia.fimExclusivo } },
          ],
        },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          numero: true,
          titulo: true,
          tipo: true,
          prioridade: true,
          status: true,
          fornecedorExterno: true,
          custoEstimado: true,
          custoReal: true,
          concluidaEm: true,
          local: { select: { nome: true } },
        },
      }),
      prisma.movimentacaoEstoque.findMany({
        where: {
          createdAt: { gte: competencia.inicio, lt: competencia.fimExclusivo },
          tipo: { in: ["SAIDA_OS", "SAIDA_MANUAL"] },
        },
        select: { custoTotal: true, quantidade: true, tipo: true },
      }),
      prisma.laudoCertificado.findMany({
        orderBy: { dataValidade: "asc" },
        select: {
          id: true,
          titulo: true,
          tipo: true,
          numeroDocumento: true,
          orgaoEmissorOuEmpresa: true,
          dataValidade: true,
          diasAntecedenciaAlerta: true,
          arquivoNome: true,
        },
      }),
      prisma.planoPreventivo.findMany({
        where: { ativo: true },
        orderBy: { proximaExecucao: "asc" },
        select: {
          id: true,
          titulo: true,
          normaReferencia: true,
          periodicidadeDias: true,
          ultimaExecucao: true,
          proximaExecucao: true,
        },
      }),
      prisma.itemEstoque.findMany({
        where: { ativo: true },
        orderBy: { nome: "asc" },
        select: {
          id: true,
          codigo: true,
          nome: true,
          unidadeMedida: true,
          quantidadeAtual: true,
          estoqueMinimo: true,
          custoUnitario: true,
        },
      }),
    ]);

  const laudos = laudosRaw.map((l) => ({
    ...l,
    ...calcularStatusLaudo(l.dataValidade, l.diasAntecedenciaAlerta),
  }));

  const preventivas = preventivasRaw.map((p) => ({
    ...p,
    ...calcularStatusPreventiva(p.proximaExecucao),
  }));

  const estoque = estoqueRaw.map((i) => ({
    id: i.id,
    codigo: i.codigo,
    nome: i.nome,
    unidadeMedida: i.unidadeMedida,
    quantidadeAtual: Number(i.quantidadeAtual),
    estoqueMinimo: Number(i.estoqueMinimo),
    custoUnitario: i.custoUnitario !== null ? Number(i.custoUnitario) : null,
    status: calcularStatusEstoque(Number(i.quantidadeAtual), Number(i.estoqueMinimo)),
  }));

  const custoEstimadoOS = ordensMes.reduce((acc, o) => acc + Number(o.custoEstimado || 0), 0);
  const custoRealOS = ordensMes.reduce((acc, o) => acc + Number(o.custoReal || 0), 0);
  const custoMateriaisMes = movimentacoesMes.reduce((acc, m) => acc + Number(m.custoTotal || 0), 0);
  const valorTotalEstoque = estoque.reduce(
    (acc, i) => acc + (i.custoUnitario ? i.custoUnitario * i.quantidadeAtual : 0),
    0
  );

  return {
    competencia,
    geradoEm: new Date().toISOString(),
    condominio: condominio
      ? {
          nome: condominio.nome,
          cnpj: condominio.cnpj,
          endereco: condominio.endereco,
          cidade: condominio.cidade,
          estado: condominio.estado,
          unidadesTotal: condominio.unidadesTotal,
          sindicoNome: condominio.sindicoNome,
          zeladorNome: condominio.zeladorNome,
        }
      : {
          nome: "Condomínio",
          cnpj: null,
          endereco: null,
          cidade: null,
          estado: null,
          unidadesTotal: 0,
          sindicoNome: null,
          zeladorNome: null,
        },
    resumo: {
      chamadosAbertosMes: chamadosMes.length,
      chamadosEmergenciaisMes: chamadosMes.filter((c) => c.prioridade === "EMERGENCIAL").length,
      chamadosConvertidosMes: chamadosMes.filter(
        (c) => c.status === "CONVERTIDO_OS" || c.status === "CONCLUIDO"
      ).length,
      osTotalMes: ordensMes.length,
      osConcluidasMes: ordensMes.filter((o) => o.status === "CONCLUIDA").length,
      custoEstimadoOS,
      custoRealOS,
      custoMateriaisMes,
      laudosVencidos: laudos.filter((l) => l.status === "VENCIDO").length,
      laudosVencendo: laudos.filter((l) => l.status === "VENCENDO").length,
      laudosVigentes: laudos.filter((l) => l.status === "VIGENTE").length,
      preventivasAtrasadas: preventivas.filter((p) => p.status === "ATRASADA").length,
      preventivasProximas: preventivas.filter((p) => p.status === "PROXIMA").length,
      preventivasEmDia: preventivas.filter((p) => p.status === "EM_DIA").length,
      estoqueItensAtivos: estoque.length,
      estoqueItensCriticos: estoque.filter((i) => i.status !== "NORMAL").length,
      valorTotalEstoque,
    },
    ordens: ordensMes.map((o) => ({
      numero: o.numero,
      titulo: o.titulo,
      tipo: o.tipo,
      status: o.status,
      localNome: o.local?.nome || "Condomínio geral",
      fornecedorExterno: o.fornecedorExterno,
      custoEstimado: o.custoEstimado !== null ? Number(o.custoEstimado) : null,
      custoReal: o.custoReal !== null ? Number(o.custoReal) : null,
      concluidaEm: o.concluidaEm,
    })),
    laudos,
    preventivas,
    estoqueCritico: estoque.filter((i) => i.status !== "NORMAL"),
  };
}

export type DadosRelatorioAssembleia = Awaited<ReturnType<typeof coletarDadosRelatorioAssembleia>>;

export async function gerarRelatorioAssembleiaPdf(
  dados: DadosRelatorioAssembleia
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(toWinAnsiSafe(`Relatorio Mensal de Manutencao - ${dados.competencia.rotulo}`));
  doc.setAuthor("FKMAN");
  doc.setCreator("FKMAN - Sistema Proprietario de Gestao Condominial");

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const PAGE_W = 595.28; // A4
  const PAGE_H = 841.89;
  const MARGIN = 42;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  const BRAND = rgb(0.106, 0.231, 0.212); // #1B3B36
  const INK = rgb(0.094, 0.125, 0.118); // #18201E
  const MUTED = rgb(0.353, 0.396, 0.384); // #5A6562
  const LINE = rgb(0.886, 0.878, 0.843); // #E2E0D7
  const SUBTLE = rgb(0.941, 0.937, 0.914); // #F0EFE9
  const DANGER = rgb(0.725, 0.22, 0.173); // #B9382C
  const WARN = rgb(0.784, 0.416, 0.169); // #C86A2B
  const OK = rgb(0.122, 0.431, 0.314); // #1F6E50
  const WHITE = rgb(1, 1, 1);

  const pages: PDFPage[] = [];
  let page = doc.addPage([PAGE_W, PAGE_H]);
  pages.push(page);
  let y = PAGE_H - MARGIN;

  const addPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    pages.push(page);
    y = PAGE_H - MARGIN;
    page.drawText(
      toWinAnsiSafe(`FKMAN - ${dados.condominio.nome} | ${dados.competencia.rotulo}`),
      { x: MARGIN, y: PAGE_H - 26, size: 8, font, color: MUTED }
    );
    page.drawLine({
      start: { x: MARGIN, y: PAGE_H - 32 },
      end: { x: PAGE_W - MARGIN, y: PAGE_H - 32 },
      thickness: 0.6,
      color: LINE,
    });
    y = PAGE_H - 52;
  };

  const ensureSpace = (needed: number) => {
    if (y - needed < MARGIN + 34) {
      addPage();
    }
  };

  const drawText = (
    text: string,
    x: number,
    yPos: number,
    options: { size?: number; f?: PDFFont; color?: ReturnType<typeof rgb> } = {}
  ) => {
    page.drawText(toWinAnsiSafe(text), {
      x,
      y: yPos,
      size: options.size ?? 9,
      font: options.f ?? font,
      color: options.color ?? INK,
    });
  };

  const drawSectionTitle = (title: string) => {
    ensureSpace(44);
    y -= 10;
    page.drawRectangle({ x: MARGIN, y: y - 4, width: 3.5, height: 14, color: BRAND });
    drawText(title, MARGIN + 10, y, { size: 11.5, f: bold, color: BRAND });
    y -= 16;
  };

  // Cabeçalho principal
  page.drawRectangle({ x: 0, y: PAGE_H - 96, width: PAGE_W, height: 96, color: BRAND });
  drawText("FKMAN  |  RELATORIO MENSAL PARA ASSEMBLEIA", MARGIN, PAGE_H - 34, {
    size: 9,
    f: bold,
    color: rgb(0.82, 0.9, 0.87),
  });
  drawText(truncar(dados.condominio.nome, 48), MARGIN, PAGE_H - 58, {
    size: 18,
    f: bold,
    color: WHITE,
  });
  const subLinha = [
    `Competencia: ${dados.competencia.rotulo}`,
    dados.condominio.cnpj ? `CNPJ: ${dados.condominio.cnpj}` : null,
    dados.condominio.unidadesTotal ? `${dados.condominio.unidadesTotal} unidades` : null,
  ]
    .filter(Boolean)
    .join("  -  ");
  drawText(subLinha, MARGIN, PAGE_H - 78, { size: 9, f: font, color: rgb(0.9, 0.94, 0.92) });

  y = PAGE_H - 118;
  drawText(
    `Emitido em ${formatarDataHoraBR(dados.geradoEm)} | Sindico(a): ${dados.condominio.sindicoNome || "-"} | Zelador(a): ${dados.condominio.zeladorNome || "-"}`,
    MARGIN,
    y,
    { size: 8.2, color: MUTED }
  );
  y -= 20;

  // 1. Resumo Executivo (4 cards horizontais)
  drawSectionTitle("1. Resumo Executivo da Operacao");
  const cardGap = 10;
  const cardW = (CONTENT_W - cardGap * 3) / 4;
  const cards = [
    {
      label: "Chamados no mes",
      value: String(dados.resumo.chamadosAbertosMes),
      detail: `${dados.resumo.chamadosConvertidosMes} convertido(s) | ${dados.resumo.chamadosEmergenciaisMes} emerg.`,
      accent: BRAND,
    },
    {
      label: "OS no periodo",
      value: `${dados.resumo.osConcluidasMes}/${dados.resumo.osTotalMes}`,
      detail: "Concluidas / total",
      accent: OK,
    },
    {
      label: "Laudos em alerta",
      value: String(dados.resumo.laudosVencidos + dados.resumo.laudosVencendo),
      detail: `${dados.resumo.laudosVencidos} venc. | ${dados.resumo.laudosVencendo} a vencer`,
      accent: dados.resumo.laudosVencidos > 0 ? DANGER : WARN,
    },
    {
      label: "Preventivas NBR",
      value: `${dados.resumo.preventivasEmDia}/${dados.preventivas.length}`,
      detail: `${dados.resumo.preventivasAtrasadas} atrasada(s)`,
      accent: dados.resumo.preventivasAtrasadas > 0 ? DANGER : OK,
    },
  ];

  cards.forEach((card, idx) => {
    const cx = MARGIN + idx * (cardW + cardGap);
    page.drawRectangle({
      x: cx,
      y: y - 54,
      width: cardW,
      height: 54,
      color: SUBTLE,
      borderColor: LINE,
      borderWidth: 0.8,
    });
    drawText(card.label, cx + 10, y - 16, { size: 7.5, f: bold, color: MUTED });
    drawText(card.value, cx + 10, y - 35, { size: 15, f: bold, color: card.accent });
    drawText(truncar(card.detail, 26), cx + 10, y - 47, { size: 7, color: MUTED });
  });
  y -= 72;

  // 2. Demonstrativo Financeiro
  drawSectionTitle("2. Demonstrativo de Custos de Manutencao");
  page.drawRectangle({
    x: MARGIN,
    y: y - 44,
    width: CONTENT_W,
    height: 44,
    color: WHITE,
    borderColor: LINE,
    borderWidth: 0.8,
  });
  const colW = CONTENT_W / 3;
  drawText("CUSTO ESTIMADO (OS)", MARGIN + 12, y - 15, { size: 7.5, f: bold, color: MUTED });
  drawText(formatarMoedaBRL(dados.resumo.custoEstimadoOS), MARGIN + 12, y - 33, {
    size: 13,
    f: bold,
    color: INK,
  });
  drawText("CUSTO REALIZADO (OS)", MARGIN + colW + 12, y - 15, { size: 7.5, f: bold, color: MUTED });
  drawText(formatarMoedaBRL(dados.resumo.custoRealOS), MARGIN + colW + 12, y - 33, {
    size: 13,
    f: bold,
    color: BRAND,
  });
  drawText("CONSUMO ALMOXARIFADO", MARGIN + colW * 2 + 12, y - 15, {
    size: 7.5,
    f: bold,
    color: MUTED,
  });
  drawText(formatarMoedaBRL(dados.resumo.custoMateriaisMes), MARGIN + colW * 2 + 12, y - 33, {
    size: 13,
    f: bold,
    color: INK,
  });
  y -= 62;

  // 3. Ordens de Serviço da Competência
  drawSectionTitle(`3. Ordens de Servico do Periodo (${dados.ordens.length})`);
  if (dados.ordens.length === 0) {
    drawText("Nenhuma Ordem de Servico registrada nesta competencia.", MARGIN, y, {
      size: 9,
      color: MUTED,
    });
    y -= 20;
  } else {
    // cabeçalho tabela
    page.drawRectangle({ x: MARGIN, y: y - 16, width: CONTENT_W, height: 18, color: SUBTLE });
    drawText("Numero", MARGIN + 6, y - 11, { size: 7.8, f: bold, color: MUTED });
    drawText("Servico / Local", MARGIN + 82, y - 11, { size: 7.8, f: bold, color: MUTED });
    drawText("Tipo", MARGIN + 305, y - 11, { size: 7.8, f: bold, color: MUTED });
    drawText("Status", MARGIN + 372, y - 11, { size: 7.8, f: bold, color: MUTED });
    drawText("Custo Real", MARGIN + 455, y - 11, { size: 7.8, f: bold, color: MUTED });
    y -= 20;

    for (const o of dados.ordens) {
      ensureSpace(24);
      drawText(o.numero, MARGIN + 6, y - 8, { size: 7.8, f: bold, color: BRAND });
      drawText(truncar(`${o.titulo} (${o.localNome})`, 46), MARGIN + 82, y - 8, { size: 7.8 });
      drawText(truncar(LABEL_TIPO_OS[o.tipo], 14), MARGIN + 305, y - 8, { size: 7.5, color: MUTED });
      drawText(truncar(LABEL_STATUS_OS[o.status], 18), MARGIN + 372, y - 8, { size: 7.5 });
      drawText(formatarMoedaBRL(o.custoReal ?? o.custoEstimado), MARGIN + 455, y - 8, { size: 7.8 });
      y -= 18;
      page.drawLine({
        start: { x: MARGIN, y: y + 5 },
        end: { x: PAGE_W - MARGIN, y: y + 5 },
        thickness: 0.4,
        color: LINE,
      });
    }
    y -= 8;
  }

  // 4. Conformidade de Laudos e ARTs
  drawSectionTitle(`4. Situacao de Laudos, Certificados e ARTs (${dados.laudos.length})`);
  page.drawRectangle({ x: MARGIN, y: y - 16, width: CONTENT_W, height: 18, color: SUBTLE });
  drawText("Documento", MARGIN + 6, y - 11, { size: 7.8, f: bold, color: MUTED });
  drawText("Tipo / Numero", MARGIN + 225, y - 11, { size: 7.8, f: bold, color: MUTED });
  drawText("Validade", MARGIN + 382, y - 11, { size: 7.8, f: bold, color: MUTED });
  drawText("Situacao", MARGIN + 448, y - 11, { size: 7.8, f: bold, color: MUTED });
  y -= 20;

  for (const l of dados.laudos) {
    ensureSpace(22);
    const statusColor = l.status === "VENCIDO" ? DANGER : l.status === "VENCENDO" ? WARN : OK;
    const statusTxt =
      l.status === "VENCIDO"
        ? `Vencido (${Math.abs(l.diasRestantes)}d)`
        : l.status === "VENCENDO"
          ? `Vence (${l.diasRestantes}d)`
          : "Vigente";
    drawText(truncar(l.titulo, 42), MARGIN + 6, y - 8, { size: 7.8 });
    drawText(truncar(`${LABEL_TIPO_LAUDO[l.tipo]}`, 30), MARGIN + 225, y - 8, {
      size: 7.5,
      color: MUTED,
    });
    drawText(formatarDataBR(l.dataValidade), MARGIN + 382, y - 8, { size: 7.8 });
    drawText(statusTxt, MARGIN + 448, y - 8, { size: 7.8, f: bold, color: statusColor });
    y -= 18;
    page.drawLine({
      start: { x: MARGIN, y: y + 5 },
      end: { x: PAGE_W - MARGIN, y: y + 5 },
      thickness: 0.4,
      color: LINE,
    });
  }
  y -= 8;

  // 5. Planos Preventivos NBR 5674
  drawSectionTitle(`5. Planos de Manutencao Preventiva (NBR 5674) (${dados.preventivas.length})`);
  page.drawRectangle({ x: MARGIN, y: y - 16, width: CONTENT_W, height: 18, color: SUBTLE });
  drawText("Plano", MARGIN + 6, y - 11, { size: 7.8, f: bold, color: MUTED });
  drawText("Ciclo", MARGIN + 275, y - 11, { size: 7.8, f: bold, color: MUTED });
  drawText("Proxima", MARGIN + 345, y - 11, { size: 7.8, f: bold, color: MUTED });
  drawText("Situacao", MARGIN + 435, y - 11, { size: 7.8, f: bold, color: MUTED });
  y -= 20;

  for (const p of dados.preventivas) {
    ensureSpace(22);
    const pColor = p.status === "ATRASADA" ? DANGER : p.status === "PROXIMA" ? WARN : OK;
    const pTxt =
      p.status === "ATRASADA"
        ? `Atrasada (${Math.abs(p.diasRestantes)}d)`
        : p.status === "PROXIMA"
          ? `Em ${p.diasRestantes}d`
          : "Em dia";
    drawText(truncar(p.titulo, 52), MARGIN + 6, y - 8, { size: 7.8 });
    drawText(`${p.periodicidadeDias} dias`, MARGIN + 275, y - 8, { size: 7.8, color: MUTED });
    drawText(formatarDataBR(p.proximaExecucao), MARGIN + 345, y - 8, { size: 7.8 });
    drawText(pTxt, MARGIN + 435, y - 8, { size: 7.8, f: bold, color: pColor });
    y -= 18;
    page.drawLine({
      start: { x: MARGIN, y: y + 5 },
      end: { x: PAGE_W - MARGIN, y: y + 5 },
      thickness: 0.4,
      color: LINE,
    });
  }
  y -= 8;

  // 6. Almoxarifado Crítico
  drawSectionTitle(`6. Almoxarifado Predial - Itens em Reposicao (${dados.estoqueCritico.length})`);
  drawText(
    `Itens ativos: ${dados.resumo.estoqueItensAtivos}  |  Valor estimado em estoque: ${formatarMoedaBRL(dados.resumo.valorTotalEstoque)}`,
    MARGIN,
    y,
    { size: 8.2, color: MUTED }
  );
  y -= 14;
  if (dados.estoqueCritico.length === 0) {
    drawText("Todos os materiais estao acima do estoque minimo.", MARGIN, y, { size: 8.5, color: OK });
    y -= 18;
  } else {
    for (const i of dados.estoqueCritico) {
      ensureSpace(20);
      drawText(
        `- [${i.codigo}] ${truncar(i.nome, 48)}: saldo ${i.quantidadeAtual} ${i.unidadeMedida} (minimo ${i.estoqueMinimo}) - ${i.status}`,
        MARGIN + 4,
        y,
        { size: 8, color: i.status === "ZERADO" ? DANGER : WARN }
      );
      y -= 14;
    }
  }

  // Bloco de Assinaturas
  ensureSpace(95);
  y -= 28;
  const sigW = (CONTENT_W - 40) / 3;
  const sigs = [
    { label: "Sindico(a)", nome: dados.condominio.sindicoNome || "" },
    { label: "Zelador(a)", nome: dados.condominio.zeladorNome || "" },
    { label: "Conselho Fiscal", nome: "" },
  ];
  sigs.forEach((s, idx) => {
    const sx = MARGIN + idx * (sigW + 20);
    page.drawLine({ start: { x: sx, y }, end: { x: sx + sigW, y }, thickness: 0.8, color: INK });
    drawText(s.label, sx, y - 13, { size: 8, f: bold, color: INK });
    if (s.nome) drawText(truncar(s.nome, 28), sx, y - 24, { size: 7.5, color: MUTED });
  });

  // Numeração de páginas no rodapé
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    p.drawText(
      toWinAnsiSafe(`FKMAN - Prestacao de Contas ${dados.competencia.rotulo} | Pagina ${idx + 1} de ${totalPages}`),
      { x: MARGIN, y: 20, size: 7.5, font, color: MUTED }
    );
  });

  return doc.save();
}
