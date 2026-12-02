import { ErrorRequestHandler } from "express";
import { rm } from "node:fs/promises";
import path from "node:path";
import { ForeignKeyConstraintError, UniqueConstraintError, ValidationError as SequelizeValidationError } from "sequelize";
import { ZodError } from "zod";
import { AppError } from "../../domain/errors/app-error";
import { config } from "../../config/env";

export const errorHandler: ErrorRequestHandler = async (error: unknown, request, response, _next) => {
  const uploaded = Array.isArray(request.files)
    ? request.files
    : request.files && typeof request.files === "object"
      ? Object.values(request.files).flat()
      : [];
  for (const file of uploaded) {
    const filePath = path.resolve(file.path);
    if (path.dirname(filePath) !== path.resolve(config.uploadDir, ".tmp")) continue;
    try {
      await rm(filePath, { force: true });
    } catch (cleanupError) {
      console.error("Falló la limpieza de una carga temporal rechazada.", cleanupError);
    }
  }

  if (response.headersSent) {
    response.destroy(error instanceof Error ? error : undefined);
    return;
  }

  if (error instanceof AppError) {
    response.status(error.status).json({
      error: {
        codigo: error.code,
        mensaje: error.message,
        ...(error.details ? { detalles: error.details } : {}),
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    const details: Record<string, string> = {};
    for (const issue of error.issues) {
      const key = issue.path.join(".") || "solicitud";
      details[key] = issue.message;
    }
    response.status(422).json({
      error: { codigo: "VALIDATION_ERROR", mensaje: "La solicitud contiene datos inválidos.", detalles: details },
    });
    return;
  }

  if ((error as { name?: string }).name === "MulterError") {
    const code = (error as { code?: string }).code;
    const status = code === "LIMIT_FILE_SIZE" || code === "LIMIT_FILE_COUNT" ? 422 : 400;
    response.status(status).json({
      error: {
        codigo: "UPLOAD_ERROR",
        mensaje: status === 422 ? "Se excedieron los límites de carga de fotografías." : "La solicitud multipart no es válida.",
      },
    });
    return;
  }

  if (error instanceof UniqueConstraintError) {
    response.status(409).json({ error: { codigo: "CONFLICT", mensaje: "El recurso ya existe." } });
    return;
  }
  if (error instanceof ForeignKeyConstraintError || error instanceof SequelizeValidationError) {
    response.status(422).json({ error: { codigo: "VALIDATION_ERROR", mensaje: "La solicitud contiene datos inválidos." } });
    return;
  }
  if ((error as { type?: string }).type === "entity.parse.failed") {
    response.status(400).json({ error: { codigo: "BAD_REQUEST", mensaje: "El JSON de la solicitud no es válido." } });
    return;
  }

  const internalCode = (error as { original?: { code?: string }; code?: string }).original?.code ??
    (error as { code?: string }).code;
  console.error("Error interno de la API.", {
    name: error instanceof Error ? error.name : "UnknownError",
    code: typeof internalCode === "string" ? internalCode : undefined,
  });
  response.status(500).json({ error: { codigo: "INTERNAL_ERROR", mensaje: "Ocurrió un error interno." } });
};
