import { describe, expect, it } from "vitest";
import {
  calcularProximaExecucao,
  calcularStatusEstoque,
  calcularStatusLaudo,
  calcularStatusPreventiva,
  formatarDataBR,
  formatarMoedaBRL,
  gerarCodigoSequencial,
  parseCompetenciaMes,
  parseDataCivil,
  podeEditarCondominio,
  podeExecutarOS,
  podeGerenciarEquipe,
  podeGerenciarOperacao,
  slugifyQr,
} from "../domain";

describe("domínio FKMAN", () => {
  const referencia = new Date("2026-12-24T15:00:00.000Z"); // 12:00 BRT

  describe("calcularStatusLaudo", () => {
    it("classifica como VENCIDO quando validade já passou", () => {
      const res = calcularStatusLaudo("2026-12-14T12:00:00.000Z", 30, referencia);
      expect(res.status).toBe("VENCIDO");
      expect(res.diasRestantes).toBe(-10);
    });

    it("classifica como VENCENDO dentro da janela de alerta", () => {
      const res = calcularStatusLaudo("2027-01-05T12:00:00.000Z", 30, referencia);
      expect(res.status).toBe("VENCENDO");
      expect(res.diasRestantes).toBe(12);
    });

    it("classifica como VENCENDO no dia exato do vencimento", () => {
      const res = calcularStatusLaudo("2026-12-24T12:00:00.000Z", 30, referencia);
      expect(res.status).toBe("VENCENDO");
      expect(res.diasRestantes).toBe(0);
    });

    it("classifica como VIGENTE fora da janela de alerta", () => {
      const res = calcularStatusLaudo("2027-06-01T12:00:00.000Z", 30, referencia);
      expect(res.status).toBe("VIGENTE");
      expect(res.diasRestantes).toBeGreaterThan(30);
    });
  });

  describe("calcularStatusPreventiva", () => {
    it("identifica preventiva ATRASADA", () => {
      const res = calcularStatusPreventiva("2026-12-21T12:00:00.000Z", referencia);
      expect(res.status).toBe("ATRASADA");
      expect(res.diasRestantes).toBe(-3);
    });

    it("identifica preventiva PROXIMA nos próximos 7 dias", () => {
      const res = calcularStatusPreventiva("2026-12-30T12:00:00.000Z", referencia);
      expect(res.status).toBe("PROXIMA");
      expect(res.diasRestantes).toBe(6);
    });

    it("identifica preventiva EM_DIA além de 7 dias", () => {
      const res = calcularStatusPreventiva("2027-01-15T12:00:00.000Z", referencia);
      expect(res.status).toBe("EM_DIA");
    });
  });

  describe("calcularProximaExecucao e datas civis", () => {
    it("soma periodicidade em dias sem deslocamento de fuso", () => {
      const base = parseDataCivil("2026-12-24");
      const proxima = calcularProximaExecucao(base, 30);
      expect(formatarDataBR(proxima)).toBe("23/01/2027");
    });

    it("garante periodicidade mínima de 1 dia", () => {
      const base = parseDataCivil("2026-12-24");
      const proxima = calcularProximaExecucao(base, 0);
      expect(formatarDataBR(proxima)).toBe("25/12/2026");
    });
  });

  describe("calcularStatusEstoque", () => {
    it("classifica como ZERADO quando saldo <= 0", () => {
      expect(calcularStatusEstoque(0, 5)).toBe("ZERADO");
      expect(calcularStatusEstoque(-2, 5)).toBe("ZERADO");
      expect(calcularStatusEstoque("0", "3")).toBe("ZERADO");
    });

    it("classifica como BAIXO quando saldo > 0 e <= mínimo", () => {
      expect(calcularStatusEstoque(5, 5)).toBe("BAIXO");
      expect(calcularStatusEstoque(2.5, 4)).toBe("BAIXO");
      expect(calcularStatusEstoque("1", "3")).toBe("BAIXO");
    });

    it("classifica como NORMAL quando saldo > mínimo", () => {
      expect(calcularStatusEstoque(6, 5)).toBe("NORMAL");
      expect(calcularStatusEstoque(1, 0)).toBe("NORMAL");
    });
  });

  describe("parseCompetenciaMes", () => {
    it("converte YYYY-MM válido para intervalo mensal em America/Sao_Paulo (UTC-3)", () => {
      const res = parseCompetenciaMes("2026-12");
      expect(res.mesKey).toBe("2026-12");
      expect(res.rotulo).toBe("Dezembro/2026");
      expect(res.inicio.toISOString()).toBe("2026-12-01T03:00:00.000Z");
      expect(res.fimExclusivo.toISOString()).toBe("2027-01-01T03:00:00.000Z");
    });

    it("faz fallback para a competência atual em valores inválidos", () => {
      const resInvalido = parseCompetenciaMes("2026-99");
      expect(resInvalido.mesKey).toMatch(/^\d{4}-\d{2}$/);
      expect(resInvalido.inicio.getTime()).toBeLessThan(resInvalido.fimExclusivo.getTime());
    });
  });

  describe("RBAC", () => {
    it("permite edição de condomínio apenas ao síndico", () => {
      expect(podeEditarCondominio("SINDICO")).toBe(true);
      expect(podeEditarCondominio("ZELADOR")).toBe(false);
      expect(podeEditarCondominio("CONSELHO")).toBe(false);
    });

    it("permite gestão operacional e equipe ao síndico e zelador", () => {
      expect(podeGerenciarOperacao("SINDICO")).toBe(true);
      expect(podeGerenciarOperacao("ZELADOR")).toBe(true);
      expect(podeGerenciarOperacao("MANUTENCISTA")).toBe(false);
      expect(podeGerenciarEquipe("ZELADOR")).toBe(true);
      expect(podeGerenciarEquipe("PORTEIRO")).toBe(false);
    });

    it("permite execução de OS ao síndico, zelador e manutencista", () => {
      expect(podeExecutarOS("MANUTENCISTA")).toBe(true);
      expect(podeExecutarOS("PORTEIRO")).toBe(false);
      expect(podeExecutarOS("MORADOR")).toBe(false);
    });
  });

  describe("formatação e códigos", () => {
    it("formata valores em reais pt-BR", () => {
      expect(formatarMoedaBRL(1850)).toContain("1.850,00");
      expect(formatarMoedaBRL(null)).toBe("—");
    });

    it("gera códigos sequenciais e slugs QR seguros", () => {
      expect(gerarCodigoSequencial("CH", 7, 2026)).toBe("CH-2026-0007");
      expect(gerarCodigoSequencial("OS", 123, 2026)).toBe("OS-2026-0123");
      expect(slugifyQr("Casa de Máquinas & QGBT")).toBe("casa-de-maquinas-qgbt");
    });
  });
});
