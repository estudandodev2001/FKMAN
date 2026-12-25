"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, History, Plus, Search } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { StatusBadge } from "@/components/StatusBadge";
import {
  formatarDataHoraBR,
  formatarMoedaBRL,
  LABEL_CATEGORIA,
  LABEL_TIPO_MOVIMENTACAO,
} from "@/lib/domain";
import type { ItemEstoqueDTO, MovimentacaoEstoqueDTO, OrdemServicoDTO } from "@/types/fkman";

export default function EstoquePage() {
  const [itens, setItens] = useState<ItemEstoqueDTO[]>([]);
  const [resumo, setResumo] = useState({ totalAtivos: 0, zerados: 0, baixos: 0, valorTotal: 0 });
  const [ordens, setOrdens] = useState<OrdemServicoDTO[]>([]);
  const [papel, setPapel] = useState("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [statusFiltro, setStatusFiltro] = useState("");
  const [busca, setBusca] = useState("");

  const [modalNovo, setModalNovo] = useState(false);
  const [itemMov, setItemMov] = useState<ItemEstoqueDTO | null>(null);
  const [itemHist, setItemHist] = useState<ItemEstoqueDTO | null>(null);
  const [movimentacoes, setMovimentacoes] = useState<MovimentacaoEstoqueDTO[]>([]);
  const [salvando, setSalvando] = useState(false);

  const [formNovo, setFormNovo] = useState({
    codigo: "",
    nome: "",
    categoria: "AREAS_COMUNS",
    unidadeMedida: "un",
    quantidadeAtual: "0",
    estoqueMinimo: "2",
    custoUnitario: "",
    localizacao: "",
    fornecedorNome: "",
  });

  const [formMov, setFormMov] = useState({
    tipo: "ENTRADA",
    quantidade: "1",
    custoTotal: "",
    ordemServicoId: "",
    somarNoCustoOS: true,
    observacao: "",
  });

  const podeCadastrar = papel === "SINDICO" || papel === "ZELADOR";
  const podeMovimentar = papel === "SINDICO" || papel === "ZELADOR" || papel === "MANUTENCISTA";

  const carregar = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (statusFiltro) qs.set("status", statusFiltro);
      if (busca.trim()) qs.set("q", busca.trim());

      const [resEst, resMe, resOS] = await Promise.all([
        fetch(`/api/estoque?${qs.toString()}`),
        fetch("/api/auth/me"),
        fetch("/api/ordens-servico"),
      ]);
      const [dEst, dMe, dOS] = await Promise.all([resEst.json(), resMe.json(), resOS.json()]);
      if (!resEst.ok) throw new Error(dEst.error || "Erro ao carregar almoxarifado.");

      setItens(dEst.itens || []);
      setResumo(dEst.resumo || { totalAtivos: 0, zerados: 0, baixos: 0, valorTotal: 0 });
      setPapel(dMe.usuario?.papel || "");
      setOrdens(
        (dOS.ordens || []).filter(
          (o: OrdemServicoDTO) => o.status !== "CANCELADA"
        )
      );
      setErro(null);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao carregar almoxarifado.");
    } finally {
      setLoading(false);
    }
  }, [statusFiltro, busca]);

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

  const handleCriarItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/estoque", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formNovo,
          quantidadeAtual: Number(formNovo.quantidadeAtual),
          estoqueMinimo: Number(formNovo.estoqueMinimo),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao cadastrar material.");
      setModalNovo(false);
      setFormNovo({
        codigo: "",
        nome: "",
        categoria: "AREAS_COMUNS",
        unidadeMedida: "un",
        quantidadeAtual: "0",
        estoqueMinimo: "2",
        custoUnitario: "",
        localizacao: "",
        fornecedorNome: "",
      });
      setFeedback(`Material "${data.item.nome}" cadastrado no almoxarifado.`);
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao cadastrar material.");
    } finally {
      setSalvando(false);
    }
  };

  const abrirMovimentacao = (item: ItemEstoqueDTO) => {
    setItemMov(item);
    setFormMov({
      tipo: "SAIDA_OS",
      quantidade: "1",
      custoTotal: "",
      ordemServicoId: "",
      somarNoCustoOS: true,
      observacao: "",
    });
  };

  const handleMovimentar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemMov) return;
    setSalvando(true);
    setErro(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/estoque/${itemMov.id}/movimentacoes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formMov,
          quantidade: Number(formMov.quantidade),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao registrar movimentação.");
      setItemMov(null);
      setFeedback(
        `Movimentação registrada. Novo saldo de "${itemMov.nome}": ${data.itemAtualizado.quantidadeAtual} ${itemMov.unidadeMedida}.`
      );
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao registrar movimentação.");
    } finally {
      setSalvando(false);
    }
  };

  const abrirHistorico = async (item: ItemEstoqueDTO) => {
    setItemHist(item);
    setMovimentacoes([]);
    try {
      const res = await fetch(`/api/estoque/${item.id}/movimentacoes`);
      const data = await res.json();
      if (res.ok) setMovimentacoes(data.movimentacoes || []);
    } catch {
      setErro("Não foi possível carregar o histórico.");
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Materiais e Reposição
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Almoxarifado Predial
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Controle peças, estoque mínimo, entradas, baixas vinculadas a OS e alertas automáticos de reposição.
          </p>
        </div>
        {podeCadastrar ? (
          <button type="button" onClick={() => setModalNovo(true)} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo material
          </button>
        ) : null}
      </header>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFiltro("")}
          className={`fkman-surface p-4 text-left cursor-pointer ${
            statusFiltro === "" ? "border-brand bg-brand-tint/40" : "hover:border-line-strong"
          }`}
        >
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
            Itens ativos
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
            {resumo.totalAtivos}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFiltro(statusFiltro === "ZERADO" ? "" : "ZERADO")}
          className={`fkman-surface p-4 text-left cursor-pointer ${
            statusFiltro === "ZERADO" ? "border-danger bg-danger-bg/50" : "hover:border-line-strong"
          }`}
        >
          <span className="text-xs font-semibold uppercase tracking-wide text-danger">Zerados</span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
            {resumo.zerados}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setStatusFiltro(statusFiltro === "BAIXO" ? "" : "BAIXO")}
          className={`fkman-surface p-4 text-left cursor-pointer ${
            statusFiltro === "BAIXO" ? "border-warn bg-warn-bg/50" : "hover:border-line-strong"
          }`}
        >
          <span className="text-xs font-semibold uppercase tracking-wide text-warn">
            Estoque baixo
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-ink">
            {resumo.baixos}
          </p>
        </button>
        <div className="fkman-surface p-4">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-secondary">
            Valor estimado
          </span>
          <p className="mt-1 font-display text-2xl font-bold tabular-nums text-brand">
            {formatarMoedaBRL(resumo.valorTotal)}
          </p>
        </div>
      </div>

      {feedback ? (
        <div className="rounded-lg border border-ok/25 bg-ok-bg px-4 py-2.5 text-sm font-medium text-ok">
          {feedback}
        </div>
      ) : null}
      {erro ? (
        <div role="alert" className="rounded-lg border border-danger/25 bg-danger-bg px-4 py-2.5 text-sm text-danger">
          {erro}
        </div>
      ) : null}

      <div className="fkman-surface flex flex-wrap items-center gap-3 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar por código, material ou localização..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="fkman-input pl-9"
            aria-label="Buscar materiais"
          />
        </div>
        <select
          aria-label="Filtrar por situação do estoque"
          value={statusFiltro}
          onChange={(e) => setStatusFiltro(e.target.value)}
          className="fkman-select w-auto min-w-[180px]"
        >
          <option value="">Todas as situações</option>
          <option value="ZERADO">Zerado</option>
          <option value="BAIXO">Estoque baixo</option>
          <option value="NORMAL">Normal</option>
        </select>
      </div>

      <section className="fkman-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="border-b border-line bg-subtle/70 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Código</th>
                <th className="px-4 py-3">Material / Local</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Saldo / Mín.</th>
                <th className="px-4 py-3">Custo Un.</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-ink-secondary">
                    Carregando almoxarifado...
                  </td>
                </tr>
              ) : itens.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-ink-secondary">
                    Nenhum item encontrado.
                  </td>
                </tr>
              ) : (
                itens.map((item) => (
                  <tr key={item.id} className="hover:bg-subtle/35">
                    <td className="px-4 py-3.5 align-top font-mono text-xs font-semibold text-brand">
                      {item.codigo}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-semibold text-ink">{item.nome}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        {[item.localizacao, item.fornecedorNome].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                      {LABEL_CATEGORIA[item.categoria]}
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs tabular-nums">
                      <p className="font-bold text-ink">
                        {item.quantidadeAtual} {item.unidadeMedida}
                      </p>
                      <p className="text-ink-muted">mín.: {item.estoqueMinimo}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs tabular-nums text-ink-secondary">
                      {formatarMoedaBRL(item.custoUnitario)}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge
                        tone={
                          item.statusEstoque === "ZERADO"
                            ? "danger"
                            : item.statusEstoque === "BAIXO"
                              ? "warning"
                              : "success"
                        }
                      >
                        {item.statusEstoque === "ZERADO"
                          ? "Zerado"
                          : item.statusEstoque === "BAIXO"
                            ? "Baixo"
                            : "Normal"}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirHistorico(item)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <History className="h-3.5 w-3.5" aria-hidden="true" />
                          Histórico
                        </button>
                        {podeMovimentar ? (
                          <button
                            type="button"
                            onClick={() => abrirMovimentacao(item)}
                            className="btn-primary px-2.5 py-1.5 text-xs"
                          >
                            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                            Movimentar
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Novo Item */}
      <ModalDialog
        open={modalNovo}
        onClose={() => setModalNovo(false)}
        title="Novo material no almoxarifado"
      >
        <form onSubmit={handleCriarItem} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="est-cod" className="block text-sm font-medium text-ink">
                Código *
              </label>
              <input
                id="est-cod"
                type="text"
                required
                placeholder="EST-009"
                value={formNovo.codigo}
                onChange={(e) => setFormNovo({ ...formNovo, codigo: e.target.value })}
                className="fkman-input mt-1 font-mono uppercase"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="est-nome" className="block text-sm font-medium text-ink">
                Nome do material *
              </label>
              <input
                id="est-nome"
                type="text"
                required
                value={formNovo.nome}
                onChange={(e) => setFormNovo({ ...formNovo, nome: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="est-cat" className="block text-sm font-medium text-ink">
                Categoria
              </label>
              <select
                id="est-cat"
                value={formNovo.categoria}
                onChange={(e) => setFormNovo({ ...formNovo, categoria: e.target.value })}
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
              <label htmlFor="est-un" className="block text-sm font-medium text-ink">
                Unidade de medida
              </label>
              <input
                id="est-un"
                type="text"
                required
                placeholder="un, rolo, balde, L, m"
                value={formNovo.unidadeMedida}
                onChange={(e) => setFormNovo({ ...formNovo, unidadeMedida: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="est-qtd" className="block text-sm font-medium text-ink">
                Saldo inicial
              </label>
              <input
                id="est-qtd"
                type="number"
                step="0.01"
                min="0"
                value={formNovo.quantidadeAtual}
                onChange={(e) => setFormNovo({ ...formNovo, quantidadeAtual: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="est-min" className="block text-sm font-medium text-ink">
                Estoque mínimo
              </label>
              <input
                id="est-min"
                type="number"
                step="0.01"
                min="0"
                value={formNovo.estoqueMinimo}
                onChange={(e) => setFormNovo({ ...formNovo, estoqueMinimo: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="est-custo" className="block text-sm font-medium text-ink">
                Custo unitário (R$)
              </label>
              <input
                id="est-custo"
                type="number"
                step="0.01"
                min="0"
                value={formNovo.custoUnitario}
                onChange={(e) => setFormNovo({ ...formNovo, custoUnitario: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="est-loc" className="block text-sm font-medium text-ink">
                Localização / prateleira
              </label>
              <input
                id="est-loc"
                type="text"
                placeholder="Ex.: Armário A1"
                value={formNovo.localizacao}
                onChange={(e) => setFormNovo({ ...formNovo, localizacao: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="est-forn" className="block text-sm font-medium text-ink">
                Fornecedor habitual
              </label>
              <input
                id="est-forn"
                type="text"
                value={formNovo.fornecedorNome}
                onChange={(e) => setFormNovo({ ...formNovo, fornecedorNome: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setModalNovo(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Salvando..." : "Salvar material"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Movimentar Estoque */}
      <ModalDialog
        open={Boolean(itemMov)}
        onClose={() => setItemMov(null)}
        title="Movimentar material"
        subtitle={
          itemMov
            ? `${itemMov.codigo} — ${itemMov.nome} (saldo atual: ${itemMov.quantidadeAtual} ${itemMov.unidadeMedida})`
            : undefined
        }
      >
        <form onSubmit={handleMovimentar} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mov-tipo" className="block text-sm font-medium text-ink">
                Tipo de movimentação
              </label>
              <select
                id="mov-tipo"
                value={formMov.tipo}
                onChange={(e) => setFormMov({ ...formMov, tipo: e.target.value })}
                className="fkman-select mt-1"
              >
                <option value="SAIDA_OS">Saída vinculada a OS</option>
                <option value="SAIDA_MANUAL">Saída avulsa</option>
                <option value="ENTRADA">Entrada / Compra</option>
                <option value="AJUSTE">Ajuste de inventário (novo saldo)</option>
              </select>
            </div>
            <div>
              <label htmlFor="mov-qtd" className="block text-sm font-medium text-ink">
                {formMov.tipo === "AJUSTE"
                  ? `Novo saldo (${itemMov?.unidadeMedida || "un"}) *`
                  : `Quantidade (${itemMov?.unidadeMedida || "un"}) *`}
              </label>
              <input
                id="mov-qtd"
                type="number"
                step="0.01"
                min={formMov.tipo === "AJUSTE" ? "0" : "0.01"}
                required
                value={formMov.quantidade}
                onChange={(e) => setFormMov({ ...formMov, quantidade: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          {formMov.tipo === "SAIDA_OS" ? (
            <>
              <div>
                <label htmlFor="mov-os" className="block text-sm font-medium text-ink">
                  Ordem de Serviço *
                </label>
                <select
                  id="mov-os"
                  required
                  value={formMov.ordemServicoId}
                  onChange={(e) => setFormMov({ ...formMov, ordemServicoId: e.target.value })}
                  className="fkman-select mt-1"
                >
                  <option value="">Selecione a OS...</option>
                  {ordens.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.numero} — {o.titulo}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={formMov.somarNoCustoOS}
                  onChange={(e) => setFormMov({ ...formMov, somarNoCustoOS: e.target.checked })}
                  className="h-4 w-4 accent-brand"
                />
                Somar custo do material ao custo real da Ordem de Serviço
              </label>
            </>
          ) : null}

          <div>
            <label htmlFor="mov-custo" className="block text-sm font-medium text-ink">
              Custo total (R$, opcional — calcula automático se vazio)
            </label>
            <input
              id="mov-custo"
              type="number"
              step="0.01"
              min="0"
              value={formMov.custoTotal}
              onChange={(e) => setFormMov({ ...formMov, custoTotal: e.target.value })}
              className="fkman-input mt-1"
            />
          </div>

          <div>
            <label htmlFor="mov-obs" className="block text-sm font-medium text-ink">
              Observação / Nota Fiscal
            </label>
            <textarea
              id="mov-obs"
              rows={2}
              value={formMov.observacao}
              onChange={(e) => setFormMov({ ...formMov, observacao: e.target.value })}
              className="fkman-textarea mt-1"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setItemMov(null)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Registrando..." : "Confirmar movimentação"}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Histórico */}
      <ModalDialog
        open={Boolean(itemHist)}
        onClose={() => setItemHist(null)}
        title="Histórico de movimentações"
        subtitle={itemHist ? `${itemHist.codigo} — ${itemHist.nome}` : undefined}
        wide
      >
        {movimentacoes.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-secondary">
            Nenhuma movimentação registrada para este material.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-line bg-subtle text-ink-secondary">
                <tr>
                  <th className="px-3 py-2">Data</th>
                  <th className="px-3 py-2">Tipo</th>
                  <th className="px-3 py-2">Qtd.</th>
                  <th className="px-3 py-2">Saldo após</th>
                  <th className="px-3 py-2">OS / Observação</th>
                  <th className="px-3 py-2">Responsável</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {movimentacoes.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2.5 whitespace-nowrap text-ink-secondary">
                      {formatarDataHoraBR(m.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-ink">
                      {LABEL_TIPO_MOVIMENTACAO[m.tipo]}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">
                      {m.quantidade} {itemHist?.unidadeMedida}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold tabular-nums">
                      {m.saldoApos}
                    </td>
                    <td className="px-3 py-2.5 text-ink-secondary">
                      {m.ordemServico ? (
                        <Link
                          href={`/ordens-servico/${m.ordemServico.id}`}
                          className="font-mono font-semibold text-brand hover:underline mr-2"
                        >
                          {m.ordemServico.numero}
                        </Link>
                      ) : null}
                      {m.observacao || "—"}
                    </td>
                    <td className="px-3 py-2.5 text-ink-secondary">{m.responsavelNome}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
