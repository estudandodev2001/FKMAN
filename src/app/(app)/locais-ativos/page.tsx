"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Plus, QrCode, Wrench } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { QrPlaqueModal } from "@/components/QrPlaqueModal";
import { StatusBadge } from "@/components/StatusBadge";
import {
  LABEL_CATEGORIA,
  LABEL_CRITICIDADE,
  LABEL_STATUS_EQUIPAMENTO,
  LABEL_TIPO_LOCAL,
} from "@/lib/domain";
import type { EquipamentoDTO, LocalDTO } from "@/types/fkman";

export default function LocaisAtivosPage() {
  const [aba, setAba] = useState<"locais" | "ativos">("locais");
  const [condominioNome, setCondominioNome] = useState("FKMAN Condomínio");
  const [locais, setLocais] = useState<LocalDTO[]>([]);
  const [equipamentos, setEquipamentos] = useState<EquipamentoDTO[]>([]);
  const [papel, setPapel] = useState("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [qrLocal, setQrLocal] = useState<LocalDTO | null>(null);

  const [modalLocal, setModalLocal] = useState(false);
  const [modalEquip, setModalEquip] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const [formLocal, setFormLocal] = useState({
    nome: "",
    codigo: "",
    tipo: "AREA_COMUM",
    parentId: "",
    descricao: "",
  });

  const [formEquip, setFormEquip] = useState({
    nome: "",
    codigo: "",
    categoria: "HIDRAULICA_BOMBAS",
    criticidade: "ALTA",
    status: "OPERACIONAL",
    fabricante: "",
    modelo: "",
    fornecedorNome: "",
    fornecedorTelefone: "",
    localId: "",
  });

  const podeGerenciar = papel === "SINDICO" || papel === "ZELADOR";

  const carregar = useCallback(async () => {
    try {
      const [resLoc, resEq, resCondo, resMe] = await Promise.all([
        fetch("/api/locais"),
        fetch("/api/equipamentos"),
        fetch("/api/condominio"),
        fetch("/api/auth/me"),
      ]);
      const [dLoc, dEq, dCondo, dMe] = await Promise.all([
        resLoc.json(),
        resEq.json(),
        resCondo.json(),
        resMe.json(),
      ]);
      if (!resLoc.ok) throw new Error(dLoc.error || "Erro ao carregar locais.");
      setLocais(dLoc.locais || []);
      setEquipamentos(dEq.equipamentos || []);
      setCondominioNome(dCondo.condominio?.nome || "FKMAN Condomínio");
      setPapel(dMe.usuario?.papel || "");
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar dados.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      await Promise.resolve();
      if (active) await carregar();
    })();
    return () => {
      active = false;
    };
  }, [carregar]);

  const handleCriarLocal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const res = await fetch("/api/locais", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formLocal),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao cadastrar local.");
      setModalLocal(false);
      setFormLocal({ nome: "", codigo: "", tipo: "AREA_COMUM", parentId: "", descricao: "" });
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao cadastrar local.");
    } finally {
      setSalvando(false);
    }
  };

  const handleCriarEquip = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    try {
      const res = await fetch("/api/equipamentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formEquip),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao cadastrar equipamento.");
      setModalEquip(false);
      setFormEquip({
        nome: "",
        codigo: "",
        categoria: "HIDRAULICA_BOMBAS",
        criticidade: "ALTA",
        status: "OPERACIONAL",
        fabricante: "",
        modelo: "",
        fornecedorNome: "",
        fornecedorTelefone: "",
        localId: "",
      });
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao cadastrar equipamento.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Estrutura Predial
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Locais e Equipamentos
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Gere placas de QR Code para áreas comuns e mantenha o inventário dos sistemas críticos.
          </p>
        </div>
        {podeGerenciar ? (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setModalLocal(true)} className="btn-secondary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo local
            </button>
            <button type="button" onClick={() => setModalEquip(true)} className="btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo equipamento
            </button>
          </div>
        ) : null}
      </header>

      <div
        role="tablist"
        aria-label="Visualização predial"
        className="inline-flex rounded-xl border border-line bg-subtle p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={aba === "locais"}
          onClick={() => setAba("locais")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
            aba === "locais" ? "bg-surface text-ink shadow-xs" : "text-ink-secondary hover:text-ink"
          }`}
        >
          <Building2 className="h-4 w-4" aria-hidden="true" />
          Locais e QR Codes ({locais.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === "ativos"}
          onClick={() => setAba("ativos")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
            aba === "ativos" ? "bg-surface text-ink shadow-xs" : "text-ink-secondary hover:text-ink"
          }`}
        >
          <Wrench className="h-4 w-4" aria-hidden="true" />
          Equipamentos ({equipamentos.length})
        </button>
      </div>

      {erro ? (
        <div role="alert" className="rounded-lg border border-danger/25 bg-danger-bg px-4 py-2.5 text-sm text-danger">
          {erro}
        </div>
      ) : null}

      {aba === "locais" ? (
        <section className="fkman-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead className="border-b border-line bg-subtle/70 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Local / Descrição</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Vínculos</th>
                  <th className="px-4 py-3 text-right">Placa QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-ink-secondary">
                      Carregando locais...
                    </td>
                  </tr>
                ) : (
                  locais.map((l) => (
                    <tr key={l.id} className="hover:bg-subtle/35">
                      <td className="px-4 py-3.5 align-top font-mono text-xs font-semibold text-brand">
                        {l.codigo}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-ink">{l.nome}</p>
                        {l.descricao ? (
                          <p className="mt-0.5 text-xs text-ink-secondary">{l.descricao}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <StatusBadge tone="neutral">{LABEL_TIPO_LOCAL[l.tipo]}</StatusBadge>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-ink-secondary tabular-nums">
                        {l._count?.equipamentos ?? 0} ativo(s) · {l._count?.chamados ?? 0} chamado(s)
                      </td>
                      <td className="px-4 py-3.5 align-top text-right">
                        <button
                          type="button"
                          onClick={() => setQrLocal(l)}
                          className="btn-secondary px-3 py-1.5 text-xs"
                        >
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          Placa QR Code
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="fkman-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead className="border-b border-line bg-subtle/70 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Equipamento</th>
                  <th className="px-4 py-3">Categoria / Local</th>
                  <th className="px-4 py-3">Fornecedor</th>
                  <th className="px-4 py-3">Criticidade</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-ink-secondary">
                      Carregando equipamentos...
                    </td>
                  </tr>
                ) : (
                  equipamentos.map((eq) => (
                    <tr key={eq.id} className="hover:bg-subtle/35">
                      <td className="px-4 py-3.5 align-top font-mono text-xs font-semibold text-brand">
                        {eq.codigo}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-ink">{eq.nome}</p>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          {[eq.fabricante, eq.modelo].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                        <p className="font-medium text-ink">{LABEL_CATEGORIA[eq.categoria]}</p>
                        <p className="mt-0.5">{eq.local.nome}</p>
                      </td>
                      <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                        <p className="font-medium text-ink">{eq.fornecedorNome || "—"}</p>
                        {eq.fornecedorTelefone ? <p className="mt-0.5">{eq.fornecedorTelefone}</p> : null}
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <StatusBadge
                          tone={
                            eq.criticidade === "CRITICA"
                              ? "danger"
                              : eq.criticidade === "ALTA"
                                ? "warning"
                                : "neutral"
                          }
                        >
                          {LABEL_CRITICIDADE[eq.criticidade]}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <StatusBadge
                          tone={
                            eq.status === "OPERACIONAL"
                              ? "success"
                              : eq.status === "INOPERANTE"
                                ? "danger"
                                : "warning"
                          }
                        >
                          {LABEL_STATUS_EQUIPAMENTO[eq.status]}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <QrPlaqueModal
        local={qrLocal}
        condominioNome={condominioNome}
        onClose={() => setQrLocal(null)}
      />

      {/* Modal Novo Local */}
      <ModalDialog
        open={modalLocal}
        onClose={() => setModalLocal(false)}
        title="Cadastrar local / área comum"
        subtitle="Um slug exclusivo de QR Code será criado automaticamente."
      >
        <form onSubmit={handleCriarLocal} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="loc-nome" className="block text-sm font-medium text-ink">
                Nome *
              </label>
              <input
                id="loc-nome"
                type="text"
                required
                value={formLocal.nome}
                onChange={(e) => setFormLocal({ ...formLocal, nome: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="loc-cod" className="block text-sm font-medium text-ink">
                Código *
              </label>
              <input
                id="loc-cod"
                type="text"
                required
                placeholder="LOC-BRQ"
                value={formLocal.codigo}
                onChange={(e) => setFormLocal({ ...formLocal, codigo: e.target.value })}
                className="fkman-input mt-1 font-mono uppercase"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="loc-tipo" className="block text-sm font-medium text-ink">
                Tipo
              </label>
              <select
                id="loc-tipo"
                value={formLocal.tipo}
                onChange={(e) => setFormLocal({ ...formLocal, tipo: e.target.value })}
                className="fkman-select mt-1"
              >
                {Object.entries(LABEL_TIPO_LOCAL).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="loc-parent" className="block text-sm font-medium text-ink">
                Local pai (opcional)
              </label>
              <select
                id="loc-parent"
                value={formLocal.parentId}
                onChange={(e) => setFormLocal({ ...formLocal, parentId: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="">Nenhum</option>
                {locais.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="loc-desc" className="block text-sm font-medium text-ink">
              Descrição
            </label>
            <textarea
              id="loc-desc"
              rows={2}
              value={formLocal.descricao}
              onChange={(e) => setFormLocal({ ...formLocal, descricao: e.target.value })}
              className="fkman-textarea mt-1"
            />
          </div>
          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setModalLocal(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Salvando..." : "Salvar local"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Novo Equipamento */}
      <ModalDialog
        open={modalEquip}
        onClose={() => setModalEquip(false)}
        title="Cadastrar equipamento predial"
      >
        <form onSubmit={handleCriarEquip} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-nome" className="block text-sm font-medium text-ink">
                Nome *
              </label>
              <input
                id="eq-nome"
                type="text"
                required
                value={formEquip.nome}
                onChange={(e) => setFormEquip({ ...formEquip, nome: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="eq-cod" className="block text-sm font-medium text-ink">
                Código *
              </label>
              <input
                id="eq-cod"
                type="text"
                required
                placeholder="EQ-BOM-03"
                value={formEquip.codigo}
                onChange={(e) => setFormEquip({ ...formEquip, codigo: e.target.value })}
                className="fkman-input mt-1 font-mono uppercase"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-cat" className="block text-sm font-medium text-ink">
                Categoria
              </label>
              <select
                id="eq-cat"
                value={formEquip.categoria}
                onChange={(e) => setFormEquip({ ...formEquip, categoria: e.target.value })}
                className="fkman-select mt-1"
              >
                {Object.entries(LABEL_CATEGORIA).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="eq-local" className="block text-sm font-medium text-ink">
                Local *
              </label>
              <select
                id="eq-local"
                required
                value={formEquip.localId}
                onChange={(e) => setFormEquip({ ...formEquip, localId: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="">Selecione...</option>
                {locais.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-crit" className="block text-sm font-medium text-ink">
                Criticidade
              </label>
              <select
                id="eq-crit"
                value={formEquip.criticidade}
                onChange={(e) => setFormEquip({ ...formEquip, criticidade: e.target.value })}
                className="fkman-select mt-1"
              >
                {Object.entries(LABEL_CRITICIDADE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="eq-status" className="block text-sm font-medium text-ink">
                Status
              </label>
              <select
                id="eq-status"
                value={formEquip.status}
                onChange={(e) => setFormEquip({ ...formEquip, status: e.target.value })}
                className="fkman-select mt-1"
              >
                {Object.entries(LABEL_STATUS_EQUIPAMENTO).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-fab" className="block text-sm font-medium text-ink">
                Fabricante
              </label>
              <input
                id="eq-fab"
                type="text"
                value={formEquip.fabricante}
                onChange={(e) => setFormEquip({ ...formEquip, fabricante: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="eq-mod" className="block text-sm font-medium text-ink">
                Modelo
              </label>
              <input
                id="eq-mod"
                type="text"
                value={formEquip.modelo}
                onChange={(e) => setFormEquip({ ...formEquip, modelo: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eq-forn" className="block text-sm font-medium text-ink">
                Empresa mantenedora
              </label>
              <input
                id="eq-forn"
                type="text"
                value={formEquip.fornecedorNome}
                onChange={(e) => setFormEquip({ ...formEquip, fornecedorNome: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="eq-tel" className="block text-sm font-medium text-ink">
                Telefone de suporte
              </label>
              <input
                id="eq-tel"
                type="text"
                value={formEquip.fornecedorTelefone}
                onChange={(e) =>
                  setFormEquip({ ...formEquip, fornecedorTelefone: e.target.value })
                }
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setModalEquip(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Salvando..." : "Salvar equipamento"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
