import { NextResponse } from "next/server";
import { hashPassword, requireRoles } from "@/lib/auth";
import { handleApiError, readJsonBody } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { getFirstZodError, usuarioUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRoles(["SINDICO", "ZELADOR"]);
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const body = await readJsonBody(request);
    const parsed = usuarioUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: getFirstZodError(parsed.error) }, { status: 400 });
    }

    const alvo = await prisma.usuario.findUnique({ where: { id } });
    if (!alvo) {
      return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
    }

    const data = parsed.data;
    if ((alvo.papel === "SINDICO" || data.papel === "SINDICO") && auth.session.papel !== "SINDICO") {
      return NextResponse.json(
        { error: "Apenas um síndico pode alterar contas com papel de síndico." },
        { status: 403 }
      );
    }

    // Impede desativar ou rebaixar o último síndico ativo
    const removendoSindico =
      alvo.papel === "SINDICO" &&
      alvo.ativo &&
      (data.ativo === false || (data.papel && data.papel !== "SINDICO"));

    if (removendoSindico) {
      const outrosSindicos = await prisma.usuario.count({
        where: { papel: "SINDICO", ativo: true, id: { not: id } },
      });
      if (outrosSindicos === 0) {
        return NextResponse.json(
          { error: "Não é possível desativar ou rebaixar o último síndico ativo do condomínio." },
          { status: 400 }
        );
      }
    }

    const updateData: Parameters<typeof prisma.usuario.update>[0]["data"] = {};
    if (data.nome !== undefined) updateData.nome = data.nome;
    if (data.papel !== undefined) updateData.papel = data.papel;
    if (data.unidade !== undefined) updateData.unidade = data.unidade;
    if (data.telefone !== undefined) updateData.telefone = data.telefone;
    if (data.ativo !== undefined) updateData.ativo = data.ativo;
    if (data.novaSenha) updateData.senhaHash = await hashPassword(data.novaSenha);

    const atualizado = await prisma.usuario.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        nome: true,
        email: true,
        papel: true,
        unidade: true,
        telefone: true,
        ativo: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ usuario: atualizado });
  } catch (error) {
    return handleApiError(error, "Não foi possível atualizar o usuário.");
  }
}
