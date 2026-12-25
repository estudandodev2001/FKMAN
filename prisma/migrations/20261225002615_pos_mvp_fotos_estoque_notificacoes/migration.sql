-- CreateEnum
CREATE TYPE "EtapaFoto" AS ENUM ('ABERTURA', 'ANTES', 'DURANTE', 'DEPOIS');

-- CreateEnum
CREATE TYPE "TipoMovimentacaoEstoque" AS ENUM ('ENTRADA', 'SAIDA_OS', 'SAIDA_MANUAL', 'AJUSTE');

-- CreateEnum
CREATE TYPE "CanalNotificacao" AS ENUM ('EMAIL', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "StatusNotificacao" AS ENUM ('ENVIADA', 'SIMULADA', 'FALHA');

-- CreateTable
CREATE TABLE "FotoEvidencia" (
    "id" TEXT NOT NULL,
    "etapa" "EtapaFoto" NOT NULL DEFAULT 'ANTES',
    "legenda" TEXT,
    "arquivoNome" TEXT NOT NULL,
    "arquivoCaminho" TEXT NOT NULL,
    "arquivoMime" TEXT NOT NULL,
    "tamanhoBytes" INTEGER NOT NULL,
    "chamadoId" TEXT,
    "ordemServicoId" TEXT,
    "enviadoPorId" TEXT,
    "enviadoPorNome" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FotoEvidencia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItemEstoque" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "categoria" "CategoriaSistema" NOT NULL DEFAULT 'AREAS_COMUNS',
    "unidadeMedida" TEXT NOT NULL DEFAULT 'un',
    "quantidadeAtual" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estoqueMinimo" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "custoUnitario" DECIMAL(12,2),
    "localizacao" TEXT,
    "fornecedorNome" TEXT,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ItemEstoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MovimentacaoEstoque" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "tipo" "TipoMovimentacaoEstoque" NOT NULL,
    "quantidade" DECIMAL(12,2) NOT NULL,
    "saldoApos" DECIMAL(12,2) NOT NULL,
    "custoTotal" DECIMAL(12,2),
    "observacao" TEXT,
    "ordemServicoId" TEXT,
    "responsavelId" TEXT,
    "responsavelNome" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MovimentacaoEstoque_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConfiguracaoNotificacao" (
    "id" TEXT NOT NULL,
    "emailAtivo" BOOLEAN NOT NULL DEFAULT false,
    "emailDestinatarios" TEXT,
    "whatsappAtivo" BOOLEAN NOT NULL DEFAULT false,
    "whatsappProvedor" TEXT NOT NULL DEFAULT 'WEBHOOK',
    "whatsappWebhookUrl" TEXT,
    "whatsappApiToken" TEXT,
    "whatsappInstancia" TEXT,
    "whatsappDestinatarios" TEXT,
    "notificarChamadoEmerg" BOOLEAN NOT NULL DEFAULT true,
    "notificarLaudoVencendo" BOOLEAN NOT NULL DEFAULT true,
    "notificarPreventivaAtras" BOOLEAN NOT NULL DEFAULT true,
    "notificarEstoqueBaixo" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ConfiguracaoNotificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LogNotificacao" (
    "id" TEXT NOT NULL,
    "canal" "CanalNotificacao" NOT NULL,
    "evento" TEXT NOT NULL,
    "destinatario" TEXT NOT NULL,
    "assunto" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "status" "StatusNotificacao" NOT NULL,
    "erroDetalhe" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LogNotificacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FotoEvidencia_chamadoId_idx" ON "FotoEvidencia"("chamadoId");

-- CreateIndex
CREATE INDEX "FotoEvidencia_ordemServicoId_idx" ON "FotoEvidencia"("ordemServicoId");

-- CreateIndex
CREATE UNIQUE INDEX "ItemEstoque_codigo_key" ON "ItemEstoque"("codigo");

-- CreateIndex
CREATE INDEX "ItemEstoque_categoria_idx" ON "ItemEstoque"("categoria");

-- CreateIndex
CREATE INDEX "ItemEstoque_ativo_idx" ON "ItemEstoque"("ativo");

-- CreateIndex
CREATE INDEX "MovimentacaoEstoque_itemId_idx" ON "MovimentacaoEstoque"("itemId");

-- CreateIndex
CREATE INDEX "MovimentacaoEstoque_ordemServicoId_idx" ON "MovimentacaoEstoque"("ordemServicoId");

-- CreateIndex
CREATE INDEX "MovimentacaoEstoque_createdAt_idx" ON "MovimentacaoEstoque"("createdAt");

-- CreateIndex
CREATE INDEX "LogNotificacao_canal_idx" ON "LogNotificacao"("canal");

-- CreateIndex
CREATE INDEX "LogNotificacao_status_idx" ON "LogNotificacao"("status");

-- CreateIndex
CREATE INDEX "LogNotificacao_createdAt_idx" ON "LogNotificacao"("createdAt");

-- AddForeignKey
ALTER TABLE "FotoEvidencia" ADD CONSTRAINT "FotoEvidencia_chamadoId_fkey" FOREIGN KEY ("chamadoId") REFERENCES "Chamado"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FotoEvidencia" ADD CONSTRAINT "FotoEvidencia_ordemServicoId_fkey" FOREIGN KEY ("ordemServicoId") REFERENCES "OrdemServico"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FotoEvidencia" ADD CONSTRAINT "FotoEvidencia_enviadoPorId_fkey" FOREIGN KEY ("enviadoPorId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimentacaoEstoque" ADD CONSTRAINT "MovimentacaoEstoque_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ItemEstoque"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimentacaoEstoque" ADD CONSTRAINT "MovimentacaoEstoque_ordemServicoId_fkey" FOREIGN KEY ("ordemServicoId") REFERENCES "OrdemServico"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MovimentacaoEstoque" ADD CONSTRAINT "MovimentacaoEstoque_responsavelId_fkey" FOREIGN KEY ("responsavelId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;
