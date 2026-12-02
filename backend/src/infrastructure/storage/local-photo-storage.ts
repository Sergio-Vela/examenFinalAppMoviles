import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { AppError } from "../../domain/errors/app-error";
import { InspectionPhoto } from "../../domain/entities/inspection";
import { NewPhoto, PhotoStorage } from "../../domain/interfaces/repositories";
import { config } from "../../config/env";

const extensionMime = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;
type ImageExtension = keyof typeof extensionMime;

function isImageExtension(value: string): value is ImageExtension {
  return Object.prototype.hasOwnProperty.call(extensionMime, value);
}

function isSafeFilename(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|webp)$/i.test(value);
}

function detectImage(bytes: Buffer): ImageExtension | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) return "png";
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") {
    return "webp";
  }
  return null;
}

function hasValidImageStructure(bytes: Buffer, extension: ImageExtension): boolean {
  if (extension === "jpg") {
    return bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 &&
      bytes[bytes.length - 2] === 0xff && bytes[bytes.length - 1] === 0xd9;
  }
  if (extension === "png") {
    return bytes.length >= 45 &&
      bytes.subarray(12, 16).toString("ascii") === "IHDR" &&
      bytes.subarray(bytes.length - 8).equals(Buffer.from([0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]));
  }
  return bytes.length >= 20 &&
    bytes.readUInt32LE(4) === bytes.length - 8 &&
    bytes.toString("ascii", 8, 12) === "WEBP";
}

async function removeIfExists(filePath: string): Promise<void> {
  await rm(filePath, { force: true });
}

export class LocalPhotoStorage implements PhotoStorage {
  private readonly temporaryDirectory = path.join(config.uploadDir, ".tmp");
  private readonly quarantineDirectory = path.join(config.uploadDir, ".quarantine");

  async initialize(): Promise<void> {
    await Promise.all([
      mkdir(config.uploadDir, { recursive: true, mode: 0o750 }),
      mkdir(this.temporaryDirectory, { recursive: true, mode: 0o700 }),
      mkdir(this.quarantineDirectory, { recursive: true, mode: 0o700 }),
    ]);
  }

  getTemporaryDirectory(): string {
    return this.temporaryDirectory;
  }

  async commitTemporary(
    files: Array<{ path: string; originalname: string; mimetype: string }>,
  ): Promise<NewPhoto[]> {
    const saved: NewPhoto[] = [];
    try {
      for (const file of files) {
        const extension = path.extname(file.originalname).slice(1).toLowerCase();
        const normalizedExtension = extension === "jpeg" ? "jpg" : extension;
        if (!isImageExtension(normalizedExtension)) {
          throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
            fotografias: "Solo se aceptan imágenes JPEG, PNG y WebP.",
          });
        }

        const contents = await readFile(file.path);
        const detectedExtension = detectImage(contents);
        const expectedMime = extensionMime[normalizedExtension];
        if (
          detectedExtension !== normalizedExtension ||
          file.mimetype.toLowerCase() !== expectedMime ||
          detectedExtension === null ||
          !hasValidImageStructure(contents, normalizedExtension)
        ) {
          throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
            fotografias: "El formato, MIME y contenido real de cada imagen deben coincidir (JPEG, PNG o WebP).",
          });
        }

        const identifier = randomUUID();
        const filename = `${identifier}.${normalizedExtension}`;
        const destination = this.getPhysicalPath(filename);
        await rename(file.path, destination);
        saved.push({
          filename,
          url: `${config.baseUrl}/media/${identifier}`,
        });
      }
      return saved;
    } catch (error) {
      const cleanup = await Promise.allSettled([
        ...saved.map((photo) => removeIfExists(this.getPhysicalPath(photo.filename))),
        ...files.map((file) => removeIfExists(file.path)),
      ]);
      const cleanupErrors = cleanup.filter((result): result is PromiseRejectedResult => result.status === "rejected");
      if (cleanupErrors.length) {
        console.error("Falló la limpieza de fotografías después de un error de carga.", cleanupErrors.map((item) => item.reason));
      }
      throw error;
    }
  }

  async removeCommitted(photos: NewPhoto[]): Promise<void> {
    const results = await Promise.allSettled(photos.map((photo) => removeIfExists(this.getPhysicalPath(photo.filename))));
    const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    if (failures.length) {
      throw new AggregateError(failures.map((failure) => failure.reason), "No se pudieron eliminar todos los archivos guardados.");
    }
  }

  async moveToQuarantine(photos: InspectionPhoto[]): Promise<string[]> {
    const moved: string[] = [];
    try {
      for (const photo of photos) {
        if (!isSafeFilename(photo.filename)) throw new Error("Nombre de archivo almacenado no válido.");
        const source = this.getPhysicalPath(photo.filename);
        const quarantine = path.join(this.quarantineDirectory, photo.filename);
        await rename(source, quarantine);
        moved.push(quarantine);
      }
      return moved;
    } catch (error) {
      const rollback = await Promise.allSettled(moved.map((quarantinePath) => this.restoreOne(quarantinePath)));
      const failures = rollback.filter((result): result is PromiseRejectedResult => result.status === "rejected");
      if (failures.length) {
        console.error("No se pudieron restaurar todos los archivos durante la cuarentena.", failures.map((item) => item.reason));
      }
      throw error;
    }
  }

  async restoreFromQuarantine(quarantinePaths: string[]): Promise<void> {
    const results = await Promise.allSettled(quarantinePaths.map((quarantinePath) => this.restoreOne(quarantinePath)));
    const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    if (failures.length) {
      throw new AggregateError(failures.map((failure) => failure.reason), "No se pudieron restaurar todos los archivos desde cuarentena.");
    }
  }

  async purgeQuarantine(quarantinePaths: string[]): Promise<void> {
    const results = await Promise.allSettled(quarantinePaths.map(async (quarantinePath) => {
      if (path.dirname(path.resolve(quarantinePath)) !== path.resolve(this.quarantineDirectory)) {
        throw new Error("Ruta de cuarentena fuera del directorio permitido.");
      }
      await removeIfExists(quarantinePath);
    }));
    const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
    if (failures.length) {
      throw new AggregateError(failures.map((failure) => failure.reason), "No se pudieron limpiar todos los archivos en cuarentena.");
    }
  }

  getPhysicalPath(filename: string): string {
    if (!isSafeFilename(filename)) throw new Error("Nombre físico de fotografía no válido.");
    return path.join(config.uploadDir, filename);
  }

  private async restoreOne(quarantinePath: string): Promise<void> {
    const filename = path.basename(quarantinePath);
    if (!isSafeFilename(filename) || path.dirname(path.resolve(quarantinePath)) !== path.resolve(this.quarantineDirectory)) {
      throw new Error("Ruta de cuarentena no válida.");
    }
    const originalPath = this.getPhysicalPath(filename);
    try {
      await stat(originalPath);
      await stat(quarantinePath);
      throw new Error("Ya existe el archivo original y el archivo en cuarentena.");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        await rename(quarantinePath, originalPath);
        return;
      }
      throw error;
    }
  }
}

export function inferMimeType(filename: string): string {
  const extension = path.extname(filename).slice(1).toLowerCase();
  return isImageExtension(extension) ? extensionMime[extension] : "application/octet-stream";
}
