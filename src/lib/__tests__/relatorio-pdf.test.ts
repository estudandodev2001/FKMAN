import { describe, expect, it } from "vitest";
import {
  gerarRelatorioAssembleiaPdf,
  toWinAnsiSafe,
  type DadosRelatorioAssembleia,
} from "../relatorio-pdf";

describe("relatório mensal de assembleia (PDF)", () => {
  it("normaliza caracteres fora de WinAnsi preservando acentuação em português", () => {
    expect(toWinAnsiSafe("Extintor CO₂ · Caixa 50 m³ → Recarga")).toBe(
      "Extintor CO2 - Caixa 50 m3 -> Recarga"
    );
    expect(toWinAnsiSafe("Manutenção elétrica — inspeção “geral”")).toBe(
      'Manutenção elétrica - inspeção "geral"'
    );
    expect(toWinAnsiSafe(null)).toBe("-");
  });

  it("gera bytes PDF válidos contendo cabeçalho %PDF- para mock de assembleia", async () => {
    const dados: DadosRelatorioAssembleia = {
      competencia: {
        mesKey: "2026-12",
        inicio: new Date("2026-12-01T03:00:00.000Z"),
        fimExclusivo: new Date("2027-01-01T03:00:00.000Z"),
        rotulo: "Dezembro/2026",
      },
      geradoEm: "2026-12-25T00:00:00.000Z",
      condominio: {
        nome: "Residencial Parque das Árvores",
        cnpj: "12.345.678/0001-90",
        endereco: "Rua das Palmeiras, 120",
        cidade: "São Paulo",
        estado: "SP",
        unidadesTotal: 96,
        sindicoNome: "Mariana Costa",
        zeladorNome: "Carlos Silva",
      },
      resumo: {
        chamadosAbertosMes: 4,
        chamadosEmergenciaisMes: 1,
        chamadosConvertidosMes: 3,
        osTotalMes: 2,
        osConcluidasMes: 1,
        custoEstimadoOS: 1850,
        custoRealOS: 1620.5,
        custoMateriaisMes: 245.9,
        laudosVencidos: 1,
        laudosVencendo: 1,
        laudosVigentes: 3,
        preventivasAtrasadas: 1,
        preventivasProximas: 1,
        preventivasEmDia: 4,
        estoqueItensAtivos: 8,
        estoqueItensCriticos: 2,
        valorTotalEstoque: 3420,
      },
      ordens: [
        {
          numero: "OS-2026-0004",
          titulo: "Troca de extintor CO₂ e válvula",
          tipo: "CORRETIVA",
          status: "CONCLUIDA",
          localNome: "Garagem SS1",
          fornecedorExterno: "SegFogo Ltda",
          custoEstimado: 650,
          custoReal: 620.5,
          concluidaEm: new Date("2026-12-18T15:00:00.000Z"),
        },
        {
          numero: "OS-2026-0005",
          titulo: "Limpeza reservatório 50 m³ → etapa 2",
          tipo: "PREVENTIVA",
          status: "EM_ANDAMENTO",
          localNome: "Cobertura",
          fornecedorExterno: null,
          custoEstimado: 1200,
          custoReal: 1000,
          concluidaEm: null,
        },
      ],
      laudos: [
        {
          id: "l1",
          titulo: "AVCB Corpo de Bombeiros",
          tipo: "AVCB_CLCB",
          numeroDocumento: "AVCB-2026-991",
          orgaoEmissorOuEmpresa: "Corpo de Bombeiros",
          dataValidade: new Date("2026-12-10T12:00:00.000Z"),
          diasAntecedenciaAlerta: 30,
          arquivoNome: "avcb.pdf",
          status: "VENCIDO",
          diasRestantes: -15,
        },
      ],
      preventivas: [
        {
          id: "p1",
          titulo: "Teste mensal do gerador",
          normaReferencia: "NBR 5674",
          periodicidadeDias: 30,
          ultimaExecucao: new Date("2026-11-20T12:00:00.000Z"),
          proximaExecucao: new Date("2026-12-20T12:00:00.000Z"),
          status: "ATRASADA",
          diasRestantes: -5,
        },
      ],
      estoqueCritico: [
        {
          id: "e1",
          codigo: "EST-002",
          nome: "Lâmpada LED Tubular 18W",
          unidadeMedida: "un",
          quantidadeAtual: 0,
          estoqueMinimo: 10,
          custoUnitario: 19.9,
          status: "ZERADO",
        },
      ],
    };

    const bytes = await gerarRelatorioAssembleiaPdf(dados);
    expect(bytes.byteLength).toBeGreaterThan(1000);
    const header = new TextDecoder("ascii").decode(bytes.slice(0, 5));
    expect(header).toBe("%PDF-");
  });
});
