"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { PapelUsuario } from "@prisma/client";
import {
  Bell,
  Building2,
  CalendarCheck2,
  ClipboardList,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  QrCode,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { LABEL_PAPEL } from "@/lib/domain";

interface AppShellProps {
  condominioNome: string;
  usuario: {
    nome: string;
    email: string;
    papel: PapelUsuario;
    unidade: string | null;
  };
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/", label: "Painel", icon: LayoutDashboard },
  { href: "/chamados", label: "Chamados", icon: QrCode },
  { href: "/ordens-servico", label: "Ordens de Serviço", icon: ClipboardList },
  { href: "/preventivas", label: "Preventivas NBR", icon: CalendarCheck2 },
  { href: "/laudos", label: "Laudos e ARTs", icon: ShieldCheck },
  { href: "/estoque", label: "Almoxarifado", icon: Package },
  { href: "/relatorios", label: "Relatórios", icon: FileText },
  { href: "/notificacoes", label: "Notificações", icon: Bell },
  { href: "/locais-ativos", label: "Locais e Ativos", icon: Building2 },
  { href: "/equipe", label: "Equipe e Condomínio", icon: Users },
];

export function AppShell({ condominioNome, usuario, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!drawer) return;
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = drawer.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      const onDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) drawer.close();
        pressedOutside = false;
      };
      drawer.addEventListener("pointerdown", onDown);
      drawer.addEventListener("pointerup", onUp);
      return () => {
        drawer.removeEventListener("pointerdown", onDown);
        drawer.removeEventListener("pointerup", onUp);
      };
    }
  }, []);

  const closeDrawer = () => {
    drawerRef.current?.close();
  };

  const renderNav = (closeOnNav: boolean) => (
    <div className="flex h-full flex-col">
      <div className="border-b border-line px-5 py-5">
        <Link
          href="/"
          onClick={closeOnNav ? closeDrawer : undefined}
          className="flex items-center gap-3"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
            <Wrench className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <span className="block font-display text-base font-bold tracking-tight text-ink">
              FKMAN
            </span>
            <span className="block truncate text-xs text-ink-secondary">{condominioNome}</span>
          </div>
        </Link>
      </div>

      <nav aria-label="Navegação principal" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={closeOnNav ? closeDrawer : undefined}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-brand-tint text-brand font-semibold"
                  : "text-ink-secondary hover:bg-subtle hover:text-ink"
              }`}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}

        <div className="my-4 border-t border-line pt-4">
          <Link
            href="/abrir-chamado"
            target="_blank"
            rel="noreferrer"
            onClick={closeOnNav ? closeDrawer : undefined}
            className="flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
          >
            <span>Portal público QR Code</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <div className="border-t border-line p-4">
        <div className="mb-3 min-w-0 px-1">
          <p className="truncate text-sm font-semibold text-ink">{usuario.nome}</p>
          <p className="truncate text-xs text-ink-secondary">
            {LABEL_PAPEL[usuario.papel]}
            {usuario.unidade ? ` · ${usuario.unidade}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="btn-secondary w-full justify-center"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          {loggingOut ? "Saindo..." : "Sair"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-canvas">
      {/* Sidebar desktop */}
      <aside className="no-print hidden w-64 shrink-0 border-r border-line bg-surface lg:sticky lg:top-0 lg:block lg:h-dvh">
        {renderNav(false)}
      </aside>

      {/* Drawer mobile via <dialog> nativo */}
      <dialog
        ref={drawerRef}
        aria-label="Menu de navegação"
        className="fkman-drawer no-print"
        {...({ closedby: "any" } as Record<string, unknown>)}
      >
        <div className="flex items-center justify-end border-b border-line px-3 py-2">
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Fechar menu"
            className="rounded-lg p-2 text-ink-secondary hover:bg-subtle hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{renderNav(true)}</div>
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header mobile */}
        <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-3 backdrop-blur-sm lg:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => drawerRef.current?.showModal()}
              aria-label="Abrir menu de navegação"
              className="rounded-lg border border-line p-2 text-ink hover:bg-subtle"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <span className="block font-display text-sm font-bold text-ink">FKMAN</span>
              <span className="block truncate text-xs text-ink-secondary">{condominioNome}</span>
            </div>
          </div>
          <Link href="/abrir-chamado" className="btn-secondary px-3 py-1.5 text-xs">
            QR Chamado
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
