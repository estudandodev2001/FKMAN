import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
};

const ALLOWED_EXTENSIONS = new Set([".pdf", ".png", ".jpg", ".jpeg", ".webp"]);

export function getLaudosUploadDir(): string {
  const baseDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "./uploads");
  return path.join(baseDir, "laudos");
}

export function sanitizeDisplayFileName(rawName: string): string {
  const base = path.basename(rawName || "documento");
  return base.replace(/[\r\n"<>|:*?\\/]+/g, "_").slice(0, 180) || "documento";
}

function resolveSafeFilePath(relativeFileName: string): string {
  const dir = getLaudosUploadDir();
  const safeName = path.basename(relativeFileName);
  const resolved = path.resolve(dir, safeName);
  if (!resolved.startsWith(dir + path.sep)) {
    throw new Error("Caminho de arquivo inválido.");
  }
  return resolved;
}

const EXT_TO_MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export async function saveLaudoFile(file: File): Promise<{
  arquivoNome: string;
  arquivoCaminho: string;
  arquivoMime: string;
}> {
  if (file.size <= 0) {
    throw new Error("O arquivo enviado está vazio.");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error("O arquivo excede o limite máximo de 10 MB.");
  }

  const extFromMime = ALLOWED_MIME_TO_EXT[file.type];
  const extFromName = path.extname(file.name).toLowerCase();
  const validExt =
    extFromMime || (ALLOWED_EXTENSIONS.has(extFromName) ? extFromName : null);

  if (!validExt) {
    throw new Error("Formato não suportado. Envie PDF, PNG, JPG ou WebP.");
  }

  const mime = EXT_TO_MIME[validExt] || "application/octet-stream";

  const dir = getLaudosUploadDir();
  await mkdir(dir, { recursive: true });

  const storedName = `${randomUUID()}${validExt}`;
  const destination = resolveSafeFilePath(storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(destination, buffer);

  return {
    arquivoNome: sanitizeDisplayFileName(file.name),
    arquivoCaminho: storedName,
    arquivoMime: mime,
  };
}

export async function readLaudoFile(arquivoCaminho: string): Promise<Buffer> {
  const safePath = resolveSafeFilePath(arquivoCaminho);
  return readFile(safePath);
}

export async function deleteLaudoFileQuietly(arquivoCaminho: string | null | undefined): Promise<void> {
  if (!arquivoCaminho) return;
  try {
    const safePath = resolveSafeFilePath(arquivoCaminho);
    await unlink(safePath);
  } catch {
    // Arquivo pode já ter sido removido manualmente
  }
}

const MAX_FOTO_BYTES = 8 * 1024 * 1024; // 8 MB

const FOTO_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const FOTO_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export function getFotosUploadDir(): string {
  const baseDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "./uploads");
  return path.join(baseDir, "fotos");
}

function resolveSafeFotoPath(relativeFileName: string): string {
  const dir = getFotosUploadDir();
  const safeName = path.basename(relativeFileName);
  const resolved = path.resolve(dir, safeName);
  if (!resolved.startsWith(dir + path.sep)) {
    throw new Error("Caminho de foto inválido.");
  }
  return resolved;
}

export async function saveFotoFile(file: File): Promise<{
  arquivoNome: string;
  arquivoCaminho: string;
  arquivoMime: string;
  tamanhoBytes: number;
}> {
  if (file.size <= 0) {
    throw new Error("A imagem enviada está vazia.");
  }
  if (file.size > MAX_FOTO_BYTES) {
    throw new Error("A imagem excede o limite máximo de 8 MB.");
  }

  const extFromMime = FOTO_MIME_TO_EXT[file.type];
  const extFromName = path.extname(file.name).toLowerCase();
  const validExt =
    extFromMime || (FOTO_EXTENSIONS.has(extFromName) ? extFromName : null);

  if (!validExt) {
    throw new Error("Formato de imagem não suportado. Envie JPG, PNG ou WebP.");
  }

  const mime = EXT_TO_MIME[validExt] || "image/jpeg";
  const dir = getFotosUploadDir();
  await mkdir(dir, { recursive: true });

  const storedName = `${randomUUID()}${validExt}`;
  const destination = resolveSafeFotoPath(storedName);
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(destination, buffer);

  return {
    arquivoNome: sanitizeDisplayFileName(file.name),
    arquivoCaminho: storedName,
    arquivoMime: mime,
    tamanhoBytes: buffer.byteLength,
  };
}

export async function readFotoFile(arquivoCaminho: string): Promise<Buffer> {
  const safePath = resolveSafeFotoPath(arquivoCaminho);
  return readFile(safePath);
}

export async function deleteFotoFileQuietly(arquivoCaminho: string | null | undefined): Promise<void> {
  if (!arquivoCaminho) return;
  try {
    const safePath = resolveSafeFotoPath(arquivoCaminho);
    await unlink(safePath);
  } catch {
    // Arquivo pode já ter sido removido manualmente
  }
}

