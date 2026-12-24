#!/bin/sh
set -e

echo "[FKMAN] Aplicando migrações do banco de dados..."
prisma migrate deploy

if [ "${RUN_SEED:-false}" = "true" ]; then
  echo "[FKMAN] Executando seed inicial (idempotente)..."
  NODE_PATH=/app/node_modules tsx prisma/seed.ts || echo "[FKMAN] Aviso: seed falhou."
fi

echo "[FKMAN] Iniciando servidor Next.js..."
exec node server.js
