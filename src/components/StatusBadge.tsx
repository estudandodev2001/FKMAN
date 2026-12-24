export type BadgeTone = "danger" | "warning" | "success" | "brand" | "neutral";

const TONE_CLASSES: Record<BadgeTone, string> = {
  danger: "bg-danger-bg text-danger border border-danger/20",
  warning: "bg-warn-bg text-warn border border-warn/20",
  success: "bg-ok-bg text-ok border border-ok/20",
  brand: "bg-brand-tint text-brand border border-brand/20",
  neutral: "bg-subtle text-ink-secondary border border-line",
};

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

export function toneForPrioridade(prioridade: string): BadgeTone {
  switch (prioridade) {
    case "EMERGENCIAL":
      return "danger";
    case "ALTA":
      return "warning";
    case "MEDIA":
      return "brand";
    default:
      return "neutral";
  }
}

export function toneForLaudoStatus(status: string): BadgeTone {
  switch (status) {
    case "VENCIDO":
      return "danger";
    case "VENCENDO":
      return "warning";
    default:
      return "success";
  }
}

export function toneForPreventivaStatus(status: string): BadgeTone {
  switch (status) {
    case "ATRASADA":
      return "danger";
    case "PROXIMA":
      return "warning";
    default:
      return "success";
  }
}

export function toneForStatusOS(status: string): BadgeTone {
  switch (status) {
    case "CONCLUIDA":
      return "success";
    case "EM_ANDAMENTO":
      return "brand";
    case "AGUARDANDO_PECA_ORCAMENTO":
      return "warning";
    case "CANCELADA":
      return "neutral";
    default:
      return "neutral";
  }
}

export function toneForStatusChamado(status: string): BadgeTone {
  switch (status) {
    case "ABERTO":
      return "warning";
    case "EM_TRIAGEM":
      return "brand";
    case "CONVERTIDO_OS":
      return "brand";
    case "CONCLUIDO":
      return "success";
    case "REJEITADO":
      return "danger";
    default:
      return "neutral";
  }
}
