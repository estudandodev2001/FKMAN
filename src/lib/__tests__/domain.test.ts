import { describe, expect, it } from "vitest";
import {
  calcularProximaExecucao,
  calcularStatusLaudo,
  calcularStatusPreventiva,
  formatarDataBR,
  formatarMoedaBRL,
  gerarCodigoSequencial,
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
