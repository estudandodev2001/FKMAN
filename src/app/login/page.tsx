"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, QrCode, Wrench } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErro(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, senha }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErro(data.error || "Não foi possível entrar. Verifique seus dados.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setErro("Falha de conexão com o servidor. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-canvas px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-white">
            <Wrench className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink">FKMAN</h1>
            <p className="text-sm text-ink-secondary">Gestão de Manutenção Condominial</p>
          </div>
        </div>

        <section className="fkman-surface p-6 sm:p-8" aria-labelledby="login-heading">
          <h2 id="login-heading" className="font-display text-lg font-semibold text-ink">
            Acesso da equipe
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Entre com seu e-mail institucional para acompanhar chamados, OS, preventivas e laudos.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            {erro ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-sm text-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{erro}</span>
              </div>
            ) : null}

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink">
                E-mail
              </label>
              <span id="email-hint" className="mt-0.5 mb-1.5 block text-xs text-ink-muted">
                Ex.: sindico@fkman.local
              </span>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                spellCheck={false}
                enterKeyHint="next"
                required
                aria-describedby="email-hint"
                data-error="email-error"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="fkman-input"
              />
              <div id="email-error" className="error-msg">
                Informe um endereço de e-mail válido.
              </div>
            </div>

            <div>
              <label htmlFor="current-password" className="block text-sm font-medium text-ink">
                Senha
              </label>
              <div className="relative mt-1.5">
                <input
                  id="current-password"
                  name="password"
                  type={mostrarSenha ? "text" : "password"}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  data-error="password-error"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  className="fkman-input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((prev) => !prev)}
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-ink-secondary hover:text-ink cursor-pointer"
                >
                  {mostrarSenha ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <div id="password-error" className="error-msg">
                Informe sua senha de acesso.
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
              {loading ? "Validando acesso..." : "Entrar no FKMAN"}
            </button>
          </form>
        </section>

        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 text-sm">
          <div className="flex items-center gap-2.5 text-ink-secondary">
            <QrCode className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <span>É morador ou visitante?</span>
          </div>
          <Link href="/abrir-chamado" className="font-semibold text-brand hover:underline">
            Abrir chamado
          </Link>
        </div>

        <p className="mt-6 text-center text-xs text-ink-muted">
          Sistema proprietário self-hosted · Todos os direitos reservados
        </p>
      </div>
    </div>
  );
}
