"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Save } from "lucide-react";
import { ModalDialog } from "@/components/ModalDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { LABEL_PAPEL } from "@/lib/domain";
import type { CondominioDTO, UsuarioDTO } from "@/types/fkman";

export default function EquipePage() {
  const [usuarios, setUsuarios] = useState<UsuarioDTO[]>([]);
  const [papelAtual, setPapelAtual] = useState("");
  const [condominio, setCondominio] = useState<CondominioDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [modalNovo, setModalNovo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [formUsuario, setFormUsuario] = useState({
    nome: "",
    email: "",
    senha: "",
    papel: "MANUTENCISTA",
    unidade: "",
    telefone: "",
  });

  const [formCondo, setFormCondo] = useState({
    nome: "",
    cnpj: "",
    endereco: "",
    cidade: "",
    estado: "",
    unidadesTotal: "0",
    blocosResumo: "",
    sindicoNome: "",
    zeladorNome: "",
    telefonePlantao: "",
  });

  const podeGerirEquipe = papelAtual === "SINDICO" || papelAtual === "ZELADOR";
  const ehSindico = papelAtual === "SINDICO";

  const carregar = useCallback(async () => {
    try {
      const [resU, resC, resMe] = await Promise.all([
        fetch("/api/usuarios"),
        fetch("/api/condominio"),
        fetch("/api/auth/me"),
      ]);
      const [dU, dC, dMe] = await Promise.all([resU.json(), resC.json(), resMe.json()]);
      if (!resU.ok) throw new Error(dU.error || "Erro ao carregar equipe.");

      setUsuarios(dU.usuarios || []);
      setPapelAtual(dMe.usuario?.papel || "");
      const condo: CondominioDTO | null = dC.condominio;
      setCondominio(condo);
      if (condo) {
        setFormCondo({
          nome: condo.nome,
          cnpj: condo.cnpj || "",
          endereco: condo.endereco || "",
          cidade: condo.cidade || "",
          estado: condo.estado || "",
          unidadesTotal: String(condo.unidadesTotal),
          blocosResumo: condo.blocosResumo || "",
          sindicoNome: condo.sindicoNome || "",
          zeladorNome: condo.zeladorNome || "",
          telefonePlantao: condo.telefonePlantao || "",
        });
      }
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

  const handleCriarUsuario = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formUsuario),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao cadastrar usuário.");
      setModalNovo(false);
      setFormUsuario({
        nome: "",
        email: "",
        senha: "",
        papel: "MANUTENCISTA",
        unidade: "",
        telefone: "",
      });
      setFeedback(`Usuário "${data.usuario.nome}" cadastrado com sucesso.`);
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao cadastrar usuário.");
    } finally {
      setSalvando(false);
    }
  };

  const handleAlternarAtivo = async (usuario: UsuarioDTO) => {
    setErro(null);
    setFeedback(null);
    const res = await fetch(`/api/usuarios/${usuario.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ativo: !usuario.ativo }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErro(data.error || "Não foi possível alterar o status do usuário.");
      return;
    }
    setFeedback(`Conta de ${usuario.nome} ${usuario.ativo ? "desativada" : "reativada"}.`);
    carregar();
  };

  const handleSalvarCondo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setErro(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/condominio", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formCondo,
          unidadesTotal: Number(formCondo.unidadesTotal),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar dados do condomínio.");
      setFeedback("Dados do condomínio atualizados.");
      carregar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Erro ao salvar condomínio.");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">
            Administração Interna
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
            Equipe e Condomínio
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Gerencie perfis de acesso (RBAC) sem limite de usuários e atualize o cadastro do condomínio.
          </p>
        </div>
        {podeGerirEquipe ? (
          <button type="button" onClick={() => setModalNovo(true)} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo usuário
          </button>
        ) : null}
      </header>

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

      <section className="fkman-surface overflow-hidden">
        <div className="border-b border-line px-5 py-4">
          <h2 className="font-display text-base font-semibold text-ink">
            Usuários e permissões ({usuarios.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-sm">
            <thead className="border-b border-line bg-subtle/70 text-xs font-semibold uppercase tracking-wide text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Nome / E-mail</th>
                <th className="px-4 py-3">Perfil</th>
                <th className="px-4 py-3">Unidade / Contato</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-ink-secondary">
                    Carregando equipe...
                  </td>
                </tr>
              ) : (
                usuarios.map((u) => (
                  <tr key={u.id} className="hover:bg-subtle/35">
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-semibold text-ink">{u.nome}</p>
                      <p className="text-xs text-ink-secondary">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge tone="brand">{LABEL_PAPEL[u.papel]}</StatusBadge>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-ink-secondary">
                      <p>{u.unidade || "—"}</p>
                      {u.telefone ? <p className="mt-0.5">{u.telefone}</p> : null}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusBadge tone={u.ativo ? "success" : "neutral"}>
                        {u.ativo ? "Ativo" : "Inativo"}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3.5 align-top text-right">
                      {podeGerirEquipe && (ehSindico || u.papel !== "SINDICO") ? (
                        <button
                          type="button"
                          onClick={() => handleAlternarAtivo(u)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          {u.ativo ? "Desativar" : "Reativar"}
                        </button>
                      ) : (
                        <span className="text-xs text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="fkman-surface p-6">
        <div className="border-b border-line pb-3">
          <h2 className="font-display text-base font-semibold text-ink">
            Dados do condomínio
          </h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            Exibidos nas placas de QR Code e no portal público de abertura de chamados.
            {!ehSindico && condominio ? " Apenas o síndico pode editar estes campos." : ""}
          </p>
        </div>

        <form onSubmit={handleSalvarCondo} className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-nome" className="block text-sm font-medium text-ink">
                Nome do condomínio *
              </label>
              <input
                id="c-nome"
                type="text"
                required
                disabled={!ehSindico}
                value={formCondo.nome}
                onChange={(e) => setFormCondo({ ...formCondo, nome: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="c-cnpj" className="block text-sm font-medium text-ink">
                CNPJ
              </label>
              <input
                id="c-cnpj"
                type="text"
                disabled={!ehSindico}
                value={formCondo.cnpj}
                onChange={(e) => setFormCondo({ ...formCondo, cnpj: e.target.value })}
                className="fkman-input mt-1 font-mono"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="c-end" className="block text-sm font-medium text-ink">
                Endereço
              </label>
              <input
                id="c-end"
                type="text"
                disabled={!ehSindico}
                value={formCondo.endereco}
                onChange={(e) => setFormCondo({ ...formCondo, endereco: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label htmlFor="c-cid" className="block text-sm font-medium text-ink">
                  Cidade
                </label>
                <input
                  id="c-cid"
                  type="text"
                  disabled={!ehSindico}
                  value={formCondo.cidade}
                  onChange={(e) => setFormCondo({ ...formCondo, cidade: e.target.value })}
                  className="fkman-input mt-1"
                />
              </div>
              <div>
                <label htmlFor="c-uf" className="block text-sm font-medium text-ink">
                  UF
                </label>
                <input
                  id="c-uf"
                  type="text"
                  maxLength={2}
                  disabled={!ehSindico}
                  value={formCondo.estado}
                  onChange={(e) => setFormCondo({ ...formCondo, estado: e.target.value.toUpperCase() })}
                  className="fkman-input mt-1 uppercase"
                />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="c-unid" className="block text-sm font-medium text-ink">
                Total de unidades
              </label>
              <input
                id="c-unid"
                type="number"
                min="0"
                disabled={!ehSindico}
                value={formCondo.unidadesTotal}
                onChange={(e) => setFormCondo({ ...formCondo, unidadesTotal: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="c-blocos" className="block text-sm font-medium text-ink">
                Resumo de torres / blocos
              </label>
              <input
                id="c-blocos"
                type="text"
                disabled={!ehSindico}
                value={formCondo.blocosResumo}
                onChange={(e) => setFormCondo({ ...formCondo, blocosResumo: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="c-sindico" className="block text-sm font-medium text-ink">
                Síndico(a)
              </label>
              <input
                id="c-sindico"
                type="text"
                disabled={!ehSindico}
                value={formCondo.sindicoNome}
                onChange={(e) => setFormCondo({ ...formCondo, sindicoNome: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="c-zelador" className="block text-sm font-medium text-ink">
                Zelador(a)
              </label>
              <input
                id="c-zelador"
                type="text"
                disabled={!ehSindico}
                value={formCondo.zeladorNome}
                onChange={(e) => setFormCondo({ ...formCondo, zeladorNome: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="c-tel" className="block text-sm font-medium text-ink">
                Telefone de plantão
              </label>
              <input
                id="c-tel"
                type="text"
                disabled={!ehSindico}
                value={formCondo.telefonePlantao}
                onChange={(e) => setFormCondo({ ...formCondo, telefonePlantao: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>

          {ehSindico ? (
            <div className="flex justify-end pt-2">
              <button type="submit" disabled={salvando} className="btn-primary">
                <Save className="h-4 w-4" aria-hidden="true" />
                {salvando ? "Salvando..." : "Salvar dados do condomínio"}
              </button>
            </div>
          ) : null}
        </form>
      </section>

      <ModalDialog
        open={modalNovo}
        onClose={() => setModalNovo(false)}
        title="Novo usuário da equipe"
      >
        <form onSubmit={handleCriarUsuario} className="space-y-4">
          <div>
            <label htmlFor="u-nome" className="block text-sm font-medium text-ink">
              Nome completo *
            </label>
            <input
              id="u-nome"
              type="text"
              required
              value={formUsuario.nome}
              onChange={(e) => setFormUsuario({ ...formUsuario, nome: e.target.value })}
              className="fkman-input mt-1"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="u-email" className="block text-sm font-medium text-ink">
                E-mail *
              </label>
              <input
                id="u-email"
                type="email"
                required
                value={formUsuario.email}
                onChange={(e) => setFormUsuario({ ...formUsuario, email: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="u-senha" className="block text-sm font-medium text-ink">
                Senha inicial (mín. 8 caracteres) *
              </label>
              <input
                id="u-senha"
                type="password"
                minLength={8}
                required
                value={formUsuario.senha}
                onChange={(e) => setFormUsuario({ ...formUsuario, senha: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="u-papel" className="block text-sm font-medium text-ink">
                Papel
              </label>
              <select
                id="u-papel"
                value={formUsuario.papel}
                onChange={(e) => setFormUsuario({ ...formUsuario, papel: e.target.value })}
                className="fkman-select mt-1"
              >
                {Object.entries(LABEL_PAPEL)
                  .filter(([k]) => ehSindico || k !== "SINDICO")
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label htmlFor="u-unid" className="block text-sm font-medium text-ink">
                Unidade / Setor
              </label>
              <input
                id="u-unid"
                type="text"
                value={formUsuario.unidade}
                onChange={(e) => setFormUsuario({ ...formUsuario, unidade: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="u-tel" className="block text-sm font-medium text-ink">
                Telefone
              </label>
              <input
                id="u-tel"
                type="text"
                value={formUsuario.telefone}
                onChange={(e) => setFormUsuario({ ...formUsuario, telefone: e.target.value })}
                className="fkman-input mt-1"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2.5 border-t border-line pt-4">
            <button type="button" onClick={() => setModalNovo(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" disabled={salvando} className="btn-primary">
              {salvando ? "Salvando..." : "Cadastrar usuário"}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
