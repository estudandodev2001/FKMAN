"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Check, Copy, ExternalLink, Printer } from "lucide-react";
import { ModalDialog } from "./ModalDialog";

interface QrPlaqueModalProps {
  local: { id: string; nome: string; codigo: string; qrSlug: string } | null;
  condominioNome: string;
  onClose: () => void;
}

export function QrPlaqueModal({ local, condominioNome, onClose }: QrPlaqueModalProps) {
  const [result, setResult] = useState<{
    forId: string;
    svg: string;
    url: string;
    error: string | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!local) return;
    let cancelled = false;

    fetch(`/api/locais/${local.id}/qrcode?format=json`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao gerar QR Code.");
        if (!cancelled) {
          setResult({ forId: local.id, svg: data.svg, url: data.url, error: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setResult({
            forId: local.id,
            svg: "",
            url: "",
            error: err instanceof Error ? err.message : "Erro ao gerar QR Code.",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [local]);

  const current = local && result?.forId === local.id ? result : null;
  const loading = Boolean(local && !current);
  const svgData = current?.svg || "";
  const url = current?.url || "";
  const error = current?.error || null;

  const handleCopy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <ModalDialog
      open={Boolean(local)}
      onClose={onClose}
      title="Placa de QR Code"
      subtitle={local ? `Imprima e fixe em ${local.nome}` : undefined}
    >
      {loading ? (
        <div className="py-12 text-center text-sm text-ink-secondary">Gerando QR Code...</div>
      ) : error ? (
        <div className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger">{error}</div>
      ) : local ? (
        <div className="flex flex-col items-center gap-5">
          <div className="qr-print-area w-full max-w-sm rounded-xl border-2 border-ink bg-white p-7 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand">
              {condominioNome}
            </p>
            <h2 className="mt-2 font-display text-xl font-bold text-ink">
              Registre uma ocorrência
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Aponte a câmera do celular para abrir um chamado de manutenção neste local.
            </p>

            <div className="mx-auto my-5 flex h-56 w-56 items-center justify-center rounded-lg border border-line bg-white p-2">
              {svgData ? (
                <Image
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgData)}`}
                  alt={`QR Code para abertura de chamado em ${local.nome}`}
                  width={208}
                  height={208}
                  unoptimized
                  className="h-full w-full"
                />
              ) : null}
            </div>

            <div className="border-t border-line pt-4">
              <p className="font-display text-base font-bold text-ink">{local.nome}</p>
              <p className="mt-0.5 font-mono text-xs text-ink-muted">Código: {local.codigo}</p>
            </div>
          </div>

          <div className="no-print w-full rounded-lg border border-line bg-subtle px-3.5 py-2.5">
            <p className="text-xs font-medium text-ink-secondary">Link direto do chamado:</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="truncate font-mono text-xs text-ink">{url}</code>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                Abrir
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="no-print flex w-full flex-wrap justify-end gap-2.5">
            <button type="button" onClick={handleCopy} className="btn-secondary">
              {copied ? <Check className="h-4 w-4 text-ok" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? "Link copiado" : "Copiar link"}
            </button>
            <button type="button" onClick={() => window.print()} className="btn-primary">
              <Printer className="h-4 w-4" aria-hidden="true" />
              Imprimir placa
            </button>
          </div>
        </div>
      ) : null}
    </ModalDialog>
  );
}
