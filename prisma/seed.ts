import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function diasOffset(dias: number): Date {
  const agora = new Date();
  const base = Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate() + dias, 12, 0, 0);
  return new Date(base);
}

async function main() {
  console.log("[seed] Iniciando carga inicial idempotente do FKMAN...");

  // 1. Condomínio único
  const existingCondo = await prisma.condominio.findFirst();
  if (!existingCondo) {
    await prisma.condominio.create({
      data: {
        nome: "Residencial Jardins do Parque",
        cnpj: "12.345.678/0001-90",
        endereco: "Av. das Palmeiras, 1240 — Jardim Botânico",
        cidade: "São Paulo",
        estado: "SP",
        unidadesTotal: 128,
        blocosResumo: "2 Torres (Torre A e Torre B), 16 andares, 4 unidades/andar",
        sindicoNome: "Helena Vasconcelos",
        zeladorNome: "Carlos Eduardo Mendes",
        telefonePlantao: "(11) 99840-1122",
      },
    });
  }

  // 2. Usuários (senha padrão de desenvolvimento: Fkman@2026)
  const senhaDevHash = await bcrypt.hash("Fkman@2026", 10);
  const usuariosSeed = [
    {
      email: "sindico@fkman.local",
      nome: "Helena Vasconcelos",
      papel: "SINDICO" as const,
      unidade: "Torre A · 1201",
      telefone: "(11) 99840-1122",
    },
    {
      email: "zelador@fkman.local",
      nome: "Carlos Eduardo Mendes",
      papel: "ZELADOR" as const,
      unidade: "Administração",
      telefone: "(11) 99840-2200",
    },
    {
      email: "manutencao@fkman.local",
      nome: "Marcos Oliveira",
      papel: "MANUTENCISTA" as const,
      unidade: "Oficina Térreo",
      telefone: "(11) 99712-3344",
    },
    {
      email: "portaria@fkman.local",
      nome: "Portaria Central",
      papel: "PORTEIRO" as const,
      unidade: "Guarita Principal",
      telefone: "(11) 3456-7890",
    },
    {
      email: "conselho@fkman.local",
      nome: "Roberto Almeida",
      papel: "CONSELHO" as const,
      unidade: "Torre B · 804",
      telefone: "(11) 99601-4455",
    },
  ];

  const usuarios = new Map<string, string>();
  for (const u of usuariosSeed) {
    const record = await prisma.usuario.upsert({
      where: { email: u.email },
      update: {},
      create: {
        ...u,
        senhaHash: senhaDevHash,
        ativo: true,
      },
    });
    usuarios.set(u.email, record.id);
  }

  // 3. Locais hierárquicos (10 locais com qrSlug)
  const raiz = await prisma.areaLocal.upsert({
    where: { codigo: "LOC-CONDO" },
    update: {},
    create: {
      codigo: "LOC-CONDO",
      nome: "Residencial Jardins do Parque",
      tipo: "CONDOMINIO",
      qrSlug: "condominio-geral",
      descricao: "Perímetro geral e áreas comuns do condomínio",
    },
  });

  const locaisFilhos = [
    { codigo: "LOC-PORT", nome: "Portaria e Acesso Social", tipo: "PORTARIA" as const, qrSlug: "portaria-social", descricao: "Guarita, eclusa de pedestres e entrada de veículos" },
    { codigo: "LOC-TOR-A", nome: "Torre A — Jacarandá", tipo: "BLOCO_TORRE" as const, qrSlug: "torre-a", descricao: "16 pavimentos, 64 unidades, hall social e escada pressurizada" },
    { codigo: "LOC-TOR-B", nome: "Torre B — Ipê", tipo: "BLOCO_TORRE" as const, qrSlug: "torre-b", descricao: "16 pavimentos, 64 unidades, hall social e escada pressurizada" },
    { codigo: "LOC-CMQ", nome: "Casa de Máquinas e QGBT", tipo: "CASA_MAQUINAS" as const, qrSlug: "casa-maquinas-qgbt", descricao: "Motores dos elevadores, quadro geral e grupo gerador" },
    { codigo: "LOC-BOM", nome: "Casa de Bombas e Cisterna", tipo: "CASA_MAQUINAS" as const, qrSlug: "casa-bombas-cisterna", descricao: "Reservatório inferior, recalque e sistema de incêndio" },
    { codigo: "LOC-GAR", nome: "Subsolo e Garagem", tipo: "GARAGEM" as const, qrSlug: "subsolo-garagem", descricao: "2 subsolos, drenagem pluvial e iluminação de emergência" },
    { codigo: "LOC-PIS", nome: "Piscina e Área de Lazer", tipo: "AREA_COMUM" as const, qrSlug: "piscina-lazer", descricao: "Piscina adulto/infantil, solário e casa de filtros" },
    { codigo: "LOC-SAL", nome: "Salão de Festas e Academia", tipo: "AREA_COMUM" as const, qrSlug: "salao-academia", descricao: "Espaço gourmet, salão principal e sala de ginástica climatizada" },
    { codigo: "LOC-COB", nome: "Cobertura, Barrilete e SPDA", tipo: "COBERTURA" as const, qrSlug: "cobertura-barrilete", descricao: "Reservatórios superiores, captação SPDA e exaustores" },
  ];

  const locais = new Map<string, string>();
  locais.set(raiz.codigo, raiz.id);

  for (const loc of locaisFilhos) {
    const record = await prisma.areaLocal.upsert({
      where: { codigo: loc.codigo },
      update: {},
      create: {
        ...loc,
        parentId: raiz.id,
      },
    });
    locais.set(loc.codigo, record.id);
  }

  // 4. Equipamentos prediais (12 ativos críticos)
  const equipamentosSeed = [
    { codigo: "EQ-ELV-A1", nome: "Elevador Social Torre A", categoria: "ELEVADORES" as const, local: "LOC-TOR-A", criticidade: "CRITICA" as const, fabricante: "Atlas Schindler", modelo: "3300", fornecedorNome: "ElevaTech Manutenção", fornecedorTelefone: "(11) 3010-4400" },
    { codigo: "EQ-ELV-A2", nome: "Elevador de Serviço Torre A", categoria: "ELEVADORES" as const, local: "LOC-TOR-A", criticidade: "ALTA" as const, fabricante: "Atlas Schindler", modelo: "3300", fornecedorNome: "ElevaTech Manutenção", fornecedorTelefone: "(11) 3010-4400" },
    { codigo: "EQ-ELV-B1", nome: "Elevador Social Torre B", categoria: "ELEVADORES" as const, local: "LOC-TOR-B", criticidade: "CRITICA" as const, fabricante: "Otis", modelo: "Gen2", fornecedorNome: "ElevaTech Manutenção", fornecedorTelefone: "(11) 3010-4400" },
    { codigo: "EQ-BOM-01", nome: "Bomba de Recalque Principal", categoria: "HIDRAULICA_BOMBAS" as const, local: "LOC-BOM", criticidade: "CRITICA" as const, fabricante: "Schneider", modelo: "ME-2230", fornecedorNome: "HidroPredial Ltda", fornecedorTelefone: "(11) 3122-5588" },
    { codigo: "EQ-BOM-02", nome: "Bomba de Recalque Reserva", categoria: "HIDRAULICA_BOMBAS" as const, local: "LOC-BOM", criticidade: "ALTA" as const, fabricante: "Schneider", modelo: "ME-2230", fornecedorNome: "HidroPredial Ltda", fornecedorTelefone: "(11) 3122-5588" },
    { codigo: "EQ-INC-01", nome: "Bomba de Incêndio e Jockey", categoria: "INCENDIO_AVCB" as const, local: "LOC-BOM", criticidade: "CRITICA" as const, fabricante: "KSB", modelo: "Meganorm", fornecedorNome: "ChamaSeg Engenharia", fornecedorTelefone: "(11) 3255-7700" },
    { codigo: "EQ-GER-01", nome: "Grupo Gerador Diesel 150 kVA", categoria: "ELETRICA_GERADOR" as const, local: "LOC-CMQ", criticidade: "CRITICA" as const, fabricante: "Stemac", modelo: "GDM-150", fornecedorNome: "EnergiaForte Geradores", fornecedorTelefone: "(11) 3399-1200" },
    { codigo: "EQ-QGB-01", nome: "Quadro Geral de Baixa Tensão (QGBT)", categoria: "ELETRICA_GERADOR" as const, local: "LOC-CMQ", criticidade: "CRITICA" as const, fabricante: "Siemens", modelo: "Sivacon", fornecedorNome: "VoltEng Elétrica", fornecedorTelefone: "(11) 3402-9910" },
    { codigo: "EQ-SPD-01", nome: "Sistema SPDA / Para-raios Cobertura", categoria: "SPDA" as const, local: "LOC-COB", criticidade: "ALTA" as const, fabricante: "Tel Engenharia", modelo: "Gaiola de Faraday", fornecedorNome: "RaioSeguro Laudos", fornecedorTelefone: "(11) 3560-8833" },
    { codigo: "EQ-AC-01", nome: "Climatização Central Salão e Academia", categoria: "CLIMATIZACAO_PMOC" as const, local: "LOC-SAL", criticidade: "MEDIA" as const, fabricante: "Daikin", modelo: "VRV IV", fornecedorNome: "ClimaPuro PMOC", fornecedorTelefone: "(11) 3678-2211" },
    { codigo: "EQ-PIS-01", nome: "Conjunto Filtro e Bomba Piscina", categoria: "PISCINA_LAZER" as const, local: "LOC-PIS", criticidade: "MEDIA" as const, fabricante: "Jacuzzi", modelo: "26TP", fornecedorNome: "ÁguaCristal Piscinas", fornecedorTelefone: "(11) 3788-9020" },
    { codigo: "EQ-POR-01", nome: "Portão Automático Garagem Principal", categoria: "SEGURANCA_ACESSO" as const, local: "LOC-PORT", criticidade: "ALTA" as const, fabricante: "PPA", modelo: "JetFlex Industrial", fornecedorNome: "AcessoTotal Automação", fornecedorTelefone: "(11) 3811-6644" },
  ];

  const equipamentos = new Map<string, string>();
  for (const eq of equipamentosSeed) {
    const record = await prisma.equipamento.upsert({
      where: { codigo: eq.codigo },
      update: {},
      create: {
        codigo: eq.codigo,
        nome: eq.nome,
        categoria: eq.categoria,
        localId: locais.get(eq.local)!,
        criticidade: eq.criticidade,
        fabricante: eq.fabricante,
        modelo: eq.modelo,
        fornecedorNome: eq.fornecedorNome,
        fornecedorTelefone: eq.fornecedorTelefone,
        status: "OPERACIONAL",
      },
    });
    equipamentos.set(eq.codigo, record.id);
  }

  // 5. Planos Preventivos NBR 5674 (8 planos: 1 atrasado, 2 próximos, 5 em dia)
  const preventivasCount = await prisma.planoPreventivo.count();
  let preventivaElevadorId: string | null = null;
  let preventivaGeradorId: string | null = null;

  if (preventivasCount === 0) {
    const prev1 = await prisma.planoPreventivo.create({
      data: {
        titulo: "Inspeção mensal e lubrificação dos elevadores",
        normaReferencia: "ABNT NBR 16083 / RIA",
        categoria: "ELEVADORES",
        descricao: "Manutenção preventiva contratual com foco em segurança de portas, cabos, freios e resgate.",
        periodicidadeDias: 30,
        responsavelTipo: "TERCEIRIZADA",
        fornecedorSugerido: "ElevaTech Manutenção",
        exigeArtLaudo: true,
        checklistPadrao: [
          "Testar intertravamento de portas em todos os pavimentos",
          "Verificar nível de óleo e ausência de vazamento na casa de máquinas",
          "Testar intercomunicador de emergência e iluminação da cabine",
          "Emitir relatório mensal de visita assinado pelo técnico",
        ],
        ultimaExecucao: diasOffset(-33),
        proximaExecucao: diasOffset(-3), // ATRASADA
        localId: locais.get("LOC-TOR-A")!,
        equipamentoId: equipamentos.get("EQ-ELV-A1")!,
      },
    });
    preventivaElevadorId = prev1.id;

    const prev2 = await prisma.planoPreventivo.create({
      data: {
        titulo: "Teste sob carga e nível de diesel do gerador",
        normaReferencia: "ABNT NBR 5674 / NFPA 110",
        categoria: "ELETRICA_GERADOR",
        descricao: "Partida assistida, verificação de baterias, combustível e transferência automática.",
        periodicidadeDias: 30,
        responsavelTipo: "TERCEIRIZADA",
        fornecedorSugerido: "EnergiaForte Geradores",
        exigeArtLaudo: false,
        checklistPadrao: [
          "Conferir nível de óleo lubrificante, líquido de arrefecimento e diesel",
          "Medir tensão das baterias de partida",
          "Executar teste de partida e transferência automática por 15 minutos",
          "Registrar horímetro atual e anomalias observadas",
        ],
        ultimaExecucao: diasOffset(-26),
        proximaExecucao: diasOffset(4), // PROXIMA
        localId: locais.get("LOC-CMQ")!,
        equipamentoId: equipamentos.get("EQ-GER-01")!,
      },
    });
    preventivaGeradorId = prev2.id;

    await prisma.planoPreventivo.createMany({
      data: [
        {
          titulo: "Vistoria semanal de bombas de recalque e incêndio",
          normaReferencia: "ABNT NBR 5674",
          categoria: "HIDRAULICA_BOMBAS",
          descricao: "Revezamento entre bombas principal/reserva e inspeção visual de selos e vazamentos.",
          periodicidadeDias: 15,
          responsavelTipo: "EQUIPE_INTERNA",
          exigeArtLaudo: false,
          checklistPadrao: [
            "Alternar chave seletora entre bomba principal e reserva",
            "Verificar ruídos anormais, vibração e vazamento no selo mecânico",
            "Conferir pressão do manômetro da bomba jockey de incêndio",
            "Confirmar ausência de água acumulada no piso da casa de bombas",
          ],
          ultimaExecucao: diasOffset(-9),
          proximaExecucao: diasOffset(6), // PROXIMA
          localId: locais.get("LOC-BOM")!,
          equipamentoId: equipamentos.get("EQ-BOM-01")!,
        },
        {
          titulo: "Limpeza de filtros e manutenção PMOC",
          normaReferencia: "Lei 13.589/2018 / PMOC",
          categoria: "CLIMATIZACAO_PMOC",
          descricao: "Higienização de filtros, bandeja de condensado e medição de temperatura do salão e academia.",
          periodicidadeDias: 30,
          responsavelTipo: "TERCEIRIZADA",
          fornecedorSugerido: "ClimaPuro PMOC",
          exigeArtLaudo: true,
          checklistPadrao: [
            "Lavar e higienizar filtros de ar das evaporadoras",
            "Desobstruir e higienizar bandejas e drenos de condensado",
            "Testar funcionamento das condensadoras e corrente elétrica",
            "Atualizar planilha assinada do PMOC",
          ],
          ultimaExecucao: diasOffset(-12),
          proximaExecucao: diasOffset(18),
          localId: locais.get("LOC-SAL")!,
          equipamentoId: equipamentos.get("EQ-AC-01")!,
        },
        {
          titulo: "Higienização e potabilidade dos reservatórios",
          normaReferencia: "ABNT NBR 5674 / Vigilância Sanitária",
          categoria: "HIDRAULICA_BOMBAS",
          descricao: "Limpeza semestral de cisternas e caixas d'água superiores com laudo bacteriológico.",
          periodicidadeDias: 180,
          responsavelTipo: "TERCEIRIZADA",
          fornecedorSugerido: "HidroPredial Ltda",
          exigeArtLaudo: true,
          checklistPadrao: [
            "Comunicar moradores com 48h de antecedência sobre interrupção",
            "Esvaziar, escovar e desinfetar paredes e tampas dos reservatórios",
            "Inspecionar boias, registros e vedação contra pragas",
            "Coletar amostra para análise físico-química e microbiológica",
          ],
          ultimaExecucao: diasOffset(-185),
          proximaExecucao: diasOffset(15),
          localId: locais.get("LOC-COB")!,
          equipamentoId: equipamentos.get("EQ-BOM-01")!,
        },
        {
          titulo: "Tratamento físico-químico e retrolavagem da piscina",
          normaReferencia: "ABNT NBR 10818",
          categoria: "PISCINA_LAZER",
          descricao: "Aferição de pH, cloro livre, alcalinidade e limpeza do pré-filtro.",
          periodicidadeDias: 7,
          responsavelTipo: "EQUIPE_INTERNA",
          exigeArtLaudo: false,
          checklistPadrao: [
            "Medir e corrigir pH (faixa ideal 7,2 a 7,6) e cloro livre",
            "Limpar cesto do pré-filtro e realizar retrolavagem quando necessário",
            "Aspirar fundo e escovar bordas",
          ],
          ultimaExecucao: diasOffset(0),
          proximaExecucao: diasOffset(12),
          localId: locais.get("LOC-PIS")!,
          equipamentoId: equipamentos.get("EQ-PIS-01")!,
        },
        {
          titulo: "Inspeção anual de SPDA e aterramento",
          normaReferencia: "ABNT NBR 5419",
          categoria: "SPDA",
          descricao: "Medição ôhmica, continuidade das descidas e inspeção de captores na cobertura.",
          periodicidadeDias: 365,
          responsavelTipo: "TERCEIRIZADA",
          fornecedorSugerido: "RaioSeguro Laudos",
          exigeArtLaudo: true,
          checklistPadrao: [
            "Inspecionar integridade dos captores Franklin e cabos de cobre",
            "Verificar caixas de inspeção e resistência de aterramento",
            "Conferir estado dos DPS no QGBT",
            "Emitir laudo técnico acompanhado de ART",
          ],
          ultimaExecucao: diasOffset(-150),
          proximaExecucao: diasOffset(215),
          localId: locais.get("LOC-COB")!,
          equipamentoId: equipamentos.get("EQ-SPD-01")!,
        },
        {
          titulo: "Revisão do portão automático e sensores antiesmagamento",
          normaReferencia: "ABNT NBR 5674",
          categoria: "SEGURANCA_ACESSO",
          descricao: "Ajuste de cremalheira, fotocélula, fim de curso e travas eletromagnéticas.",
          periodicidadeDias: 60,
          responsavelTipo: "TERCEIRIZADA",
          fornecedorSugerido: "AcessoTotal Automação",
          exigeArtLaudo: false,
          checklistPadrao: [
            "Testar sensores de fotocélula e reversão por obstáculo",
            "Lubrificar roldanas, guias e verificar tensão das molas",
            "Conferir tempo de fechamento automático e luz de alerta",
          ],
          ultimaExecucao: diasOffset(-20),
          proximaExecucao: diasOffset(40),
          localId: locais.get("LOC-PORT")!,
          equipamentoId: equipamentos.get("EQ-POR-01")!,
        },
      ],
    });
  } else {
    const elev = await prisma.planoPreventivo.findFirst({ where: { categoria: "ELEVADORES" } });
    const ger = await prisma.planoPreventivo.findFirst({ where: { categoria: "ELETRICA_GERADOR" } });
    preventivaElevadorId = elev?.id ?? null;
    preventivaGeradorId = ger?.id ?? null;
  }

  // 6. Laudos / Certificados (7 itens: 1 VENCIDO, 2 VENCENDO, 4 VIGENTES)
  if ((await prisma.laudoCertificado.count()) === 0) {
    await prisma.laudoCertificado.createMany({
      data: [
        {
          titulo: "Laudo de Limpeza e Potabilidade dos Reservatórios",
          tipo: "POTABILIDADE_RESERVATORIO",
          numeroDocumento: "POT-2026-084",
          orgaoEmissorOuEmpresa: "HidroPredial Ltda",
          responsavelTecnico: "Eng. Química Fernanda Rocha · CRQ 04412890",
          dataEmissao: diasOffset(-190),
          dataValidade: diasOffset(-10), // VENCIDO
          diasAntecedenciaAlerta: 30,
          observacoes: "Agendar limpeza semestral com urgência e emitir nova análise bacteriológica.",
          localId: locais.get("LOC-COB")!,
        },
        {
          titulo: "RIA — Relatório de Inspeção Anual dos Elevadores",
          tipo: "RIA_ELEVADOR",
          numeroDocumento: "RIA-2026-1192",
          orgaoEmissorOuEmpresa: "ElevaTech Manutenção",
          responsavelTecnico: "Eng. Mecânico Paulo Ribeiro · CREA 5069123456",
          dataEmissao: diasOffset(-353),
          dataValidade: diasOffset(12), // VENCENDO
          diasAntecedenciaAlerta: 30,
          observacoes: "Vistoria final agendada com a empresa mantenedora antes do vencimento municipal.",
          localId: locais.get("LOC-TOR-A")!,
          equipamentoId: equipamentos.get("EQ-ELV-A1")!,
        },
        {
          titulo: "Certificado de Recarga e Teste Hidrostático de Extintores",
          tipo: "EXTINTORES_INCENDIO",
          numeroDocumento: "EXT-2026-441",
          orgaoEmissorOuEmpresa: "ChamaSeg Engenharia",
          responsavelTecnico: "Téc. Sérgio Martins",
          dataEmissao: diasOffset(-340),
          dataValidade: diasOffset(25), // VENCENDO
          diasAntecedenciaAlerta: 30,
          observacoes: "Total de 48 extintores (PQS, CO₂ e água pressurizada) distribuídos nas torres e subsolo.",
          localId: locais.get("LOC-GAR")!,
        },
        {
          titulo: "AVCB — Auto de Vistoria do Corpo de Bombeiros",
          tipo: "AVCB_CLCB",
          numeroDocumento: "AVCB-482910-SP",
          orgaoEmissorOuEmpresa: "Corpo de Bombeiros da PMESP",
          responsavelTecnico: "Eng. Civil Rafael Costa · CREA 5068001122",
          dataEmissao: diasOffset(-200),
          dataValidade: diasOffset(890), // VIGENTE
          diasAntecedenciaAlerta: 60,
          observacoes: "Renovação trienal válida para toda a edificação residencial.",
          localId: raiz.id,
        },
        {
          titulo: "PMOC — Plano de Manutenção, Operação e Controle",
          tipo: "PMOC",
          numeroDocumento: "PMOC-2026-019",
          orgaoEmissorOuEmpresa: "ClimaPuro PMOC",
          responsavelTecnico: "Eng. Mecânico André Souza · CREA 5069887766",
          dataEmissao: diasOffset(-120),
          dataValidade: diasOffset(245), // VIGENTE
          diasAntecedenciaAlerta: 30,
          observacoes: "Conforme Lei nº 13.589/2018 para ambientes climatizados de uso comum.",
          localId: locais.get("LOC-SAL")!,
          equipamentoId: equipamentos.get("EQ-AC-01")!,
        },
        {
          titulo: "Laudo Técnico de Inspeção SPDA (Para-raios)",
          tipo: "SPDA",
          numeroDocumento: "SPDA-2026-305",
          orgaoEmissorOuEmpresa: "RaioSeguro Laudos",
          responsavelTecnico: "Eng. Eletricista Marcelo Lima · CREA 5067712345",
          dataEmissao: diasOffset(-150),
          dataValidade: diasOffset(215), // VIGENTE
          diasAntecedenciaAlerta: 45,
          observacoes: "Ensaios de continuidade e aterramento aprovados conforme ABNT NBR 5419.",
          localId: locais.get("LOC-COB")!,
          equipamentoId: equipamentos.get("EQ-SPD-01")!,
        },
        {
          titulo: "Certificado de Dedetização e Desratização",
          tipo: "DEDETIZACAO",
          numeroDocumento: "PRAG-2026-077",
          orgaoEmissorOuEmpresa: "BioSafe Controle de Pragas",
          responsavelTecnico: "Bióloga Carla Dias · CRBio 087654",
          dataEmissao: diasOffset(-60),
          dataValidade: diasOffset(120), // VIGENTE
          diasAntecedenciaAlerta: 20,
          observacoes: "Aplicação em áreas comuns, lixeira, ralos e garagens.",
          localId: raiz.id,
        },
      ],
    });
  }

  // 7. Chamados (4) e Ordens de Serviço (4)
  const ano = new Date().getFullYear();
  if ((await prisma.chamado.count()) === 0) {
    const ch1 = await prisma.chamado.create({
      data: {
        protocolo: `CH-${ano}-0001`,
        titulo: "Vazamento próximo à bomba principal no subsolo",
        descricao: "Identificada poça d'água constante ao lado do manômetro da bomba de recalque principal durante a ronda noturna.",
        prioridade: "EMERGENCIAL",
        status: "CONVERTIDO_OS",
        origem: "PORTARIA",
        solicitanteNome: "Portaria Central",
        solicitanteUnidade: "Guarita",
        localId: locais.get("LOC-BOM")!,
        equipamentoId: equipamentos.get("EQ-BOM-01")!,
        abertoPorId: usuarios.get("portaria@fkman.local")!,
      },
    });

    await prisma.chamado.createMany({
      data: [
        {
          protocolo: `CH-${ano}-0002`,
          titulo: "Lâmpada de emergência apagada no 4º andar",
          descricao: "Luminária de emergência da escada da Torre B não acende no botão de teste.",
          prioridade: "ALTA",
          status: "ABERTO",
          origem: "QR_CODE",
          solicitanteNome: "Juliana Ferreira",
          solicitanteUnidade: "Torre B · 402",
          solicitanteContato: "(11) 99123-4567",
          localId: locais.get("LOC-TOR-B")!,
        },
        {
          protocolo: `CH-${ano}-0003`,
          titulo: "Portão da garagem fecha lentamente com ruído metálico",
          descricao: "Nos horários de pico o portão está arrastando na guia inferior e emitindo estalo.",
          prioridade: "MEDIA",
          status: "EM_TRIAGEM",
          origem: "QR_CODE",
          solicitanteNome: "Ricardo Nascimento",
          solicitanteUnidade: "Torre A · 903",
          solicitanteContato: "(11) 99234-5678",
          localId: locais.get("LOC-PORT")!,
          equipamentoId: equipamentos.get("EQ-POR-01")!,
        },
        {
          protocolo: `CH-${ano}-0004`,
          titulo: "Torneira do banheiro do salão de festas pingando",
          descricao: "Vazamento contínuo na pia feminina do salão de festas após evento do fim de semana.",
          prioridade: "BAIXA",
          status: "ABERTO",
          origem: "QR_CODE",
          solicitanteNome: "Camila Duarte",
          solicitanteUnidade: "Torre A · 304",
          localId: locais.get("LOC-SAL")!,
        },
      ],
    });

    if ((await prisma.ordemServico.count()) === 0) {
      await prisma.ordemServico.create({
        data: {
          numero: `OS-${ano}-0001`,
          titulo: "Reparo de vazamento na bomba de recalque principal",
          descricao: "Inspecionar selo mecânico, gaxetas e flange de recalque da bomba principal; manter bomba reserva operando.",
          tipo: "CORRETIVA",
          prioridade: "EMERGENCIAL",
          status: "EM_ANDAMENTO",
          localId: locais.get("LOC-BOM")!,
          equipamentoId: equipamentos.get("EQ-BOM-01")!,
          chamadoId: ch1.id,
          responsavelId: usuarios.get("zelador@fkman.local")!,
          fornecedorExterno: "HidroPredial Ltda",
          prazoLimite: diasOffset(1),
          custoEstimado: 1850.0,
          itensChecklist: {
            create: [
              { ordem: 1, descricao: "Isolar registro de sucção e chavear para bomba reserva", concluido: true },
              { ordem: 2, descricao: "Substituir selo mecânico e anéis de vedação", concluido: false },
              { ordem: 3, descricao: "Testar pressão de recalque e estanqueidade por 30 min", concluido: false },
            ],
          },
          historico: {
            create: [
              {
                autorId: usuarios.get("zelador@fkman.local")!,
                autorNome: "Carlos Eduardo Mendes",
                acao: "Chamado convertido em OS",
                detalhe: `Origem: ${ch1.protocolo} · Prioridade emergencial`,
              },
              {
                autorId: usuarios.get("zelador@fkman.local")!,
                autorNome: "Carlos Eduardo Mendes",
                acao: "Status alterado para Em andamento",
                detalhe: "Bomba reserva assumiu o abastecimento; equipe técnica acionada.",
              },
            ],
          },
        },
      });

      await prisma.ordemServico.create({
        data: {
          numero: `OS-${ano}-0002`,
          titulo: "Preventiva mensal — Gerador Diesel 150 kVA",
          descricao: "Execução programada de verificação de fluídos, baterias e partida automática.",
          tipo: "PREVENTIVA",
          prioridade: "ALTA",
          status: "ABERTA",
          localId: locais.get("LOC-CMQ")!,
          equipamentoId: equipamentos.get("EQ-GER-01")!,
          planoPreventivoId: preventivaGeradorId,
          responsavelId: usuarios.get("manutencao@fkman.local")!,
          fornecedorExterno: "EnergiaForte Geradores",
          prazoLimite: diasOffset(4),
          custoEstimado: 680.0,
          itensChecklist: {
            create: [
              { ordem: 1, descricao: "Conferir nível de óleo lubrificante, arrefecimento e diesel", concluido: true },
              { ordem: 2, descricao: "Medir tensão das baterias de partida", concluido: false },
              { ordem: 3, descricao: "Executar teste de transferência automática por 15 minutos", concluido: false },
            ],
          },
          historico: {
            create: [
              {
                autorId: usuarios.get("sindico@fkman.local")!,
                autorNome: "Helena Vasconcelos",
                acao: "OS gerada a partir de plano preventivo",
                detalhe: "Plano NBR 5674 do grupo gerador",
              },
            ],
          },
        },
      });

      await prisma.ordemServico.create({
        data: {
          numero: `OS-${ano}-0003`,
          titulo: "Substituição de botoeira de chamada no 6º andar Torre A",
          descricao: "Botoeira de descida do elevador social com mau contato intermitente.",
          tipo: "CORRETIVA",
          prioridade: "MEDIA",
          status: "AGUARDANDO_PECA_ORCAMENTO",
          localId: locais.get("LOC-TOR-A")!,
          equipamentoId: equipamentos.get("EQ-ELV-A1")!,
          planoPreventivoId: preventivaElevadorId,
          responsavelId: usuarios.get("zelador@fkman.local")!,
          fornecedorExterno: "ElevaTech Manutenção",
          prazoLimite: diasOffset(7),
          custoEstimado: 420.0,
          itensChecklist: {
            create: [
              { ordem: 1, descricao: "Aprovar orçamento da peça original", concluido: true },
              { ordem: 2, descricao: "Instalar nova botoeira e testar iluminação LED", concluido: false },
            ],
          },
          historico: {
            create: [
              {
                autorId: usuarios.get("zelador@fkman.local")!,
                autorNome: "Carlos Eduardo Mendes",
                acao: "Aguardando peça/orçamento",
                detalhe: "Peça solicitada ao fornecedor, previsão de chegada em 3 dias úteis.",
              },
            ],
          },
        },
      });

      await prisma.ordemServico.create({
        data: {
          numero: `OS-${ano}-0004`,
          titulo: "Calibração de sensores e limpeza da casa de filtros",
          descricao: "Manutenção corretiva leve e ajuste de temporizador da piscina adulta.",
          tipo: "CORRETIVA",
          prioridade: "BAIXA",
          status: "CONCLUIDA",
          localId: locais.get("LOC-PIS")!,
          equipamentoId: equipamentos.get("EQ-PIS-01")!,
          responsavelId: usuarios.get("manutencao@fkman.local")!,
          prazoLimite: diasOffset(-5),
          concluidaEm: diasOffset(-4),
          custoEstimado: 250.0,
          custoReal: 195.5,
          relatoExecucao: "Pré-filtro limpo, vedação substituída e temporizador recalibrado para 2 ciclos diários de 4h.",
          itensChecklist: {
            create: [
              { ordem: 1, descricao: "Desligar disjuntor e drenar pré-filtro", concluido: true },
              { ordem: 2, descricao: "Substituir anel o-ring da tampa", concluido: true },
              { ordem: 3, descricao: "Testar ciclo automático de filtragem", concluido: true },
            ],
          },
          historico: {
            create: [
              {
                autorId: usuarios.get("manutencao@fkman.local")!,
                autorNome: "Marcos Oliveira",
                acao: "OS concluída",
                detalhe: "Custo real abaixo do estimado (R$ 195,50).",
              },
            ],
          },
        },
      });
    }
  }

  // 8. Almoxarifado Predial (8 itens: 1 ZERADO, 2 BAIXO, 5 NORMAL)
  const itensSeed = [
    { codigo: "EST-001", nome: "Lâmpada LED Tubular T8 18W 6500K", categoria: "ELETRICA_GERADOR" as const, unidadeMedida: "un", quantidadeAtual: 24, estoqueMinimo: 10, custoUnitario: 22.9, localizacao: "Armário A1", fornecedorNome: "Elétrica Paulistana" },
    { codigo: "EST-002", nome: "Luminária de Emergência 30 LEDs", categoria: "INCENDIO_AVCB" as const, unidadeMedida: "un", quantidadeAtual: 0, estoqueMinimo: 4, custoUnitario: 46.5, localizacao: "Armário A2", fornecedorNome: "ChamaSeg Engenharia" },
    { codigo: "EST-003", nome: "Selo Mecânico para Bomba ME-2230", categoria: "HIDRAULICA_BOMBAS" as const, unidadeMedida: "un", quantidadeAtual: 1, estoqueMinimo: 2, custoUnitario: 185.0, localizacao: "Gaveta B1", fornecedorNome: "HidroPredial Ltda" },
    { codigo: "EST-004", nome: "Cloro Granulado Estabilizado (Balde 10 kg)", categoria: "PISCINA_LAZER" as const, unidadeMedida: "balde", quantidadeAtual: 1, estoqueMinimo: 2, custoUnitario: 215.0, localizacao: "Casa de Filtros", fornecedorNome: "ÁguaCristal Piscinas" },
    { codigo: "EST-005", nome: "Anel O-Ring Vedação Pré-Filtro Piscina", categoria: "PISCINA_LAZER" as const, unidadeMedida: "un", quantidadeAtual: 6, estoqueMinimo: 2, custoUnitario: 28.0, localizacao: "Casa de Filtros", fornecedorNome: "ÁguaCristal Piscinas" },
    { codigo: "EST-006", nome: "Reparo para Torneira de Pressão Deca", categoria: "HIDRAULICA_BOMBAS" as const, unidadeMedida: "un", quantidadeAtual: 8, estoqueMinimo: 3, custoUnitario: 34.5, localizacao: "Gaveta B3", fornecedorNome: "HidroPredial Ltda" },
    { codigo: "EST-007", nome: "Fita Isolante Antichama 20m", categoria: "ELETRICA_GERADOR" as const, unidadeMedida: "rolo", quantidadeAtual: 12, estoqueMinimo: 4, custoUnitario: 9.8, localizacao: "Armário A1", fornecedorNome: "Elétrica Paulistana" },
    { codigo: "EST-008", nome: "Filtro Descartável G4 (PMOC)", categoria: "CLIMATIZACAO_PMOC" as const, unidadeMedida: "un", quantidadeAtual: 10, estoqueMinimo: 4, custoUnitario: 62.0, localizacao: "Depósito Subsolo", fornecedorNome: "ClimaPuro PMOC" },
  ];

  const itensMap = new Map<string, string>();
  for (const item of itensSeed) {
    const rec = await prisma.itemEstoque.upsert({
      where: { codigo: item.codigo },
      update: {},
      create: item,
    });
    itensMap.set(item.codigo, rec.id);
  }

  if ((await prisma.movimentacaoEstoque.count()) === 0) {
    const os4 = await prisma.ordemServico.findUnique({ where: { numero: `OS-${ano}-0004` } });
    await prisma.movimentacaoEstoque.createMany({
      data: [
        {
          itemId: itensMap.get("EST-001")!,
          tipo: "ENTRADA",
          quantidade: 30,
          saldoApos: 24,
          custoTotal: 687.0,
          observacao: "Reposição semestral de iluminação das garagens.",
          responsavelId: usuarios.get("zelador@fkman.local")!,
          responsavelNome: "Carlos Eduardo Mendes",
        },
        {
          itemId: itensMap.get("EST-005")!,
          tipo: "SAIDA_OS",
          quantidade: 1,
          saldoApos: 6,
          custoTotal: 28.0,
          observacao: "Substituição de anel de vedação na OS da piscina.",
          ordemServicoId: os4?.id ?? null,
          responsavelId: usuarios.get("manutencao@fkman.local")!,
          responsavelNome: "Marcos Oliveira",
        },
        {
          itemId: itensMap.get("EST-002")!,
          tipo: "SAIDA_MANUAL",
          quantidade: 2,
          saldoApos: 0,
          custoTotal: 93.0,
          observacao: "Troca de luminárias queimadas no hall da Torre A.",
          responsavelId: usuarios.get("zelador@fkman.local")!,
          responsavelNome: "Carlos Eduardo Mendes",
        },
      ],
    });
  }

  // 9. Configuração padrão de Notificações
  if ((await prisma.configuracaoNotificacao.count()) === 0) {
    await prisma.configuracaoNotificacao.create({
      data: {
        emailAtivo: false,
        emailDestinatarios: "sindico@fkman.local, zelador@fkman.local",
        whatsappAtivo: false,
        whatsappProvedor: "WEBHOOK",
        whatsappDestinatarios: "5511998401122",
        notificarChamadoEmerg: true,
        notificarLaudoVencendo: true,
        notificarPreventivaAtras: true,
        notificarEstoqueBaixo: true,
      },
    });
  }

  console.log("[seed] Carga inicial concluída com sucesso.");
}

main()
  .catch((err) => {
    console.error("[seed] Erro:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
