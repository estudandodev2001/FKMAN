-- CreateEnum
CREATE TYPE "PapelUsuario" AS ENUM ('SINDICO', 'ZELADOR', 'MANUTENCISTA', 'PORTEIRO', 'CONSELHO', 'MORADOR');

-- CreateEnum
CREATE TYPE "TipoLocal" AS ENUM ('CONDOMINIO', 'BLOCO_TORRE', 'AREA_COMUM', 'CASA_MAQUINAS', 'GARAGEM', 'COBERTURA', 'PORTARIA', 'UNIDADE');

-- CreateEnum
CREATE TYPE "CategoriaSistema" AS ENUM ('ELEVADORES', 'HIDRAULICA_BOMBAS', 'ELETRICA_GERADOR', 'INCENDIO_AVCB', 'SPDA', 'CLIMATIZACAO_PMOC', 'PISCINA_LAZER', 'SEGURANCA_ACESSO', 'ESTRUTURAL_FACHADA', 'AREAS_COMUNS');

-- CreateEnum
CREATE TYPE "StatusEquipamento" AS ENUM ('OPERACIONAL', 'EM_MANUTENCAO', 'INOPERANTE', 'DESATIVADO');

-- CreateEnum
CREATE TYPE "NivelCriticidade" AS ENUM ('CRITICA', 'ALTA', 'MEDIA', 'BAIXA');

-- CreateEnum
CREATE TYPE "Prioridade" AS ENUM ('EMERGENCIAL', 'ALTA', 'MEDIA', 'BAIXA');

-- CreateEnum
CREATE TYPE "StatusChamado" AS ENUM ('ABERTO', 'EM_TRIAGEM', 'CONVERTIDO_OS', 'CONCLUIDO', 'REJEITADO');

-- CreateEnum
CREATE TYPE "OrigemChamado" AS ENUM ('QR_CODE', 'PORTAL_INTERNO', 'PORTARIA', 'RONDA_ZELADOR');

-- CreateEnum
CREATE TYPE "TipoOS" AS ENUM ('CORRETIVA', 'PREVENTIVA', 'MELHORIA', 'REFORMA_NBR16280');

-- CreateEnum
CREATE TYPE "StatusOS" AS ENUM ('ABERTA', 'EM_ANDAMENTO', 'AGUARDANDO_PECA_ORCAMENTO', 'CONCLUIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "ResponsavelTipo" AS ENUM ('EQUIPE_INTERNA', 'TERCEIRIZADA');

-- CreateEnum
CREATE TYPE "TipoLaudo" AS ENUM ('AVCB_CLCB', 'RIA_ELEVADOR', 'PMOC', 'POTABILIDADE_RESERVATORIO', 'SPDA', 'EXTINTORES_INCENDIO', 'DEDETIZACAO', 'TERMOGRAFIA_NR10', 'ART_REFORMA_NBR16280', 'SEGURO_PREDIAL', 'OUTRO');

-- CreateTable
CREATE TABLE "Condominio" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cnpj" TEXT,
    "endereco" TEXT,
    "cidade" TEXT,
    "estado" TEXT,
    "unidadesTotal" INTEGER NOT NULL DEFAULT 0,
    "blocosResumo" TEXT,
    "sindicoNome" TEXT,
    "zeladorNome" TEXT,
    "telefonePlantao" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Condominio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" "PapelUsuario" NOT NULL DEFAULT 'MORADOR',
    "unidade" TEXT,
    "telefone" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AreaLocal" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "tipo" "TipoLocal" NOT NULL DEFAULT 'AREA_COMUM',
    "qrSlug" TEXT NOT NULL,
    "parentId" TEXT,
    "descricao" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AreaLocal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Equipamento" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "categoria" "CategoriaSistema" NOT NULL,
    "fabricante" TEXT,
    "modelo" TEXT,
    "numeroSerie" TEXT,
    "status" "StatusEquipamento" NOT NULL DEFAULT 'OPERACIONAL',
    "criticidade" "NivelCriticidade" NOT NULL DEFAULT 'MEDIA',
    "dataInstalacao" TIMESTAMP(3),
    "garantiaAte" TIMESTAMP(3),
    "fornecedorNome" TEXT,
    "fornecedorTelefone" TEXT,
    "observacoes" TEXT,
    "localId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Equipamento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Chamado" (
    "id" TEXT NOT NULL,
    "protocolo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "prioridade" "Prioridade" NOT NULL DEFAULT 'MEDIA',
    "status" "StatusChamado" NOT NULL DEFAULT 'ABERTO',
    "origem" "OrigemChamado" NOT NULL DEFAULT 'QR_CODE',
    "solicitanteNome" TEXT NOT NULL,
    "solicitanteUnidade" TEXT,
    "solicitanteContato" TEXT,
    "localId" TEXT,
    "equipamentoId" TEXT,
    "abertoPorId" TEXT,
    "motivoRejeicao" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Chamado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrdemServico" (
    "id" TEXT NOT NULL,
    "numero" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "tipo" "TipoOS" NOT NULL DEFAULT 'CORRETIVA',
    "prioridade" "Prioridade" NOT NULL DEFAULT 'MEDIA',
    "status" "StatusOS" NOT NULL DEFAULT 'ABERTA',
    "localId" TEXT,
    "equipamentoId" TEXT,
    "chamadoId" TEXT,
    "planoPreventivoId" TEXT,
    "responsavelId" TEXT,
    "fornecedorExterno" TEXT,
    "prazoLimite" TIMESTAMP(3),
    "concluidaEm" TIMESTAMP(3),
    "custoEstimado" DECIMAL(12,2),
    "custoReal" DECIMAL(12,2),
    "relatoExecucao" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrdemServico_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemChecklistOS" (
    "id" TEXT NOT NULL,
    "ordemServicoId" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "concluido" BOOLEAN NOT NULL DEFAULT false,
    "observacao" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ItemChecklistOS_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HistoricoOS" (
    "id" TEXT NOT NULL,
    "ordemServicoId" TEXT NOT NULL,
    "autorId" TEXT,
    "autorNome" TEXT NOT NULL,
    "acao" TEXT NOT NULL,
    "detalhe" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HistoricoOS_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanoPreventivo" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "normaReferencia" TEXT,
    "categoria" "CategoriaSistema" NOT NULL,
    "descricao" TEXT,
    "periodicidadeDias" INTEGER NOT NULL,
    "responsavelTipo" "ResponsavelTipo" NOT NULL DEFAULT 'TERCEIRIZADA',
    "fornecedorSugerido" TEXT,
    "exigeArtLaudo" BOOLEAN NOT NULL DEFAULT false,
    "checklistPadrao" JSONB NOT NULL,
    "ultimaExecucao" TIMESTAMP(3),
    "proximaExecucao" TIMESTAMP(3) NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "localId" TEXT,
    "equipamentoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlanoPreventivo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LaudoCertificado" (
    "id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "tipo" "TipoLaudo" NOT NULL,
    "numeroDocumento" TEXT,
    "orgaoEmissorOuEmpresa" TEXT,
    "responsavelTecnico" TEXT,
    "dataEmissao" TIMESTAMP(3) NOT NULL,
    "dataValidade" TIMESTAMP(3) NOT NULL,
    "diasAntecedenciaAlerta" INTEGER NOT NULL DEFAULT 30,
    "observacoes" TEXT,
    "arquivoNome" TEXT,
    "arquivoCaminho" TEXT,
    "arquivoMime" TEXT,
    "localId" TEXT,
    "equipamentoId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LaudoCertificado_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "AreaLocal_codigo_key" ON "AreaLocal"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "AreaLocal_qrSlug_key" ON "AreaLocal"("qrSlug");

-- CreateIndex
CREATE INDEX "AreaLocal_parentId_idx" ON "AreaLocal"("parentId");

-- CreateIndex
CREATE INDEX "AreaLocal_tipo_idx" ON "AreaLocal"("tipo");

-- CreateIndex
CREATE UNIQUE INDEX "Equipamento_codigo_key" ON "Equipamento"("codigo");

-- CreateIndex
CREATE INDEX "Equipamento_localId_idx" ON "Equipamento"("localId");

-- CreateIndex
CREATE INDEX "Equipamento_categoria_idx" ON "Equipamento"("categoria");

-- CreateIndex
CREATE INDEX "Equipamento_status_idx" ON "Equipamento"("status");

-- CreateIndex
CREATE UNIQUE INDEX "Chamado_protocolo_key" ON "Chamado"("protocolo");

-- CreateIndex
CREATE INDEX "Chamado_status_idx" ON "Chamado"("status");

-- CreateIndex
CREATE INDEX "Chamado_prioridade_idx" ON "Chamado"("prioridade");

-- CreateIndex
CREATE INDEX "Chamado_localId_idx" ON "Chamado"("localId");

-- CreateIndex
CREATE UNIQUE INDEX "OrdemServico_numero_key" ON "OrdemServico"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "OrdemServico_chamadoId_key" ON "OrdemServico"("chamadoId");

-- CreateIndex
CREATE INDEX "OrdemServico_status_idx" ON "OrdemServico"("status");

-- CreateIndex
CREATE INDEX "OrdemServico_prioridade_idx" ON "OrdemServico"("prioridade");

-- CreateIndex
CREATE INDEX "OrdemServico_planoPreventivoId_idx" ON "OrdemServico"("planoPreventivoId");

-- CreateIndex
CREATE INDEX "OrdemServico_responsavelId_idx" ON "OrdemServico"("responsavelId");

-- CreateIndex
CREATE INDEX "ItemChecklistOS_ordemServicoId_idx" ON "ItemChecklistOS"("ordemServicoId");

-- CreateIndex
CREATE INDEX "HistoricoOS_ordemServicoId_idx" ON "HistoricoOS"("ordemServicoId");

-- CreateIndex
CREATE INDEX "PlanoPreventivo_proximaExecucao_idx" ON "PlanoPreventivo"("proximaExecucao");

-- CreateIndex
CREATE INDEX "PlanoPreventivo_categoria_idx" ON "PlanoPreventivo"("categoria");

-- CreateIndex
CREATE INDEX "LaudoCertificado_dataValidade_idx" ON "LaudoCertificado"("dataValidade");

-- CreateIndex
CREATE INDEX "LaudoCertificado_tipo_idx" ON "LaudoCertificado"("tipo");

-- AddForeignKey
ALTER TABLE "AreaLocal" ADD CONSTRAINT "AreaLocal_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "AreaLocal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Equipamento" ADD CONSTRAINT "Equipamento_localId_fkey" FOREIGN KEY ("localId") REFERENCES "AreaLocal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chamado" ADD CONSTRAINT "Chamado_localId_fkey" FOREIGN KEY ("localId") REFERENCES "AreaLocal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chamado" ADD CONSTRAINT "Chamado_equipamentoId_fkey" FOREIGN KEY ("equipamentoId") REFERENCES "Equipamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chamado" ADD CONSTRAINT "Chamado_abertoPorId_fkey" FOREIGN KEY ("abertoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdemServico" ADD CONSTRAINT "OrdemServico_localId_fkey" FOREIGN KEY ("localId") REFERENCES "AreaLocal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdemServico" ADD CONSTRAINT "OrdemServico_equipamentoId_fkey" FOREIGN KEY ("equipamentoId") REFERENCES "Equipamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdemServico" ADD CONSTRAINT "OrdemServico_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "Chamado"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdemServico" ADD CONSTRAINT "OrdemServico_planoPreventivoId_fkey" FOREIGN KEY ("planoPreventivoId") REFERENCES "PlanoPreventivo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrdemServico" ADD CONSTRAINT "OrdemServico_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItemChecklistOS" ADD CONSTRAINT "ItemChecklistOS_ordemServicoId_fkey" FOREIGN KEY ("ordemServicoId") REFERENCES "OrdemServico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricoOS" ADD CONSTRAINT "HistoricoOS_ordemServicoId_fkey" FOREIGN KEY ("ordemServicoId") REFERENCES "OrdemServico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HistoricoOS" ADD CONSTRAINT "HistoricoOS_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanoPreventivo" ADD CONSTRAINT "PlanoPreventivo_localId_fkey" FOREIGN KEY ("localId") REFERENCES "AreaLocal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanoPreventivo" ADD CONSTRAINT "PlanoPreventivo_equipamentoId_fkey" FOREIGN KEY ("equipamentoId") REFERENCES "Equipamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaudoCertificado" ADD CONSTRAINT "LaudoCertificado_localId_fkey" FOREIGN KEY ("localId") REFERENCES "AreaLocal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LaudoCertificado" ADD CONSTRAINT "LaudoCertificado_equipamentoId_fkey" FOREIGN KEY ("equipamentoId") REFERENCES "Equipamento"("id") ON DELETE SET NULL ON UPDATE CASCADE;
