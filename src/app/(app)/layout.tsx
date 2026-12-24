import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const condominio = await prisma.condominio.findFirst({
    select: { nome: true },
  });

  return (
    <AppShell
      condominioNome={condominio?.nome || "FKMAN Condomínio"}
      usuario={{
        nome: session.nome,
        email: session.email,
        papel: session.papel,
        unidade: session.unidade,
      }}
    >
      {children}
    </AppShell>
  );
}
