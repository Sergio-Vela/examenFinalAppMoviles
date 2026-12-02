import { createReadStream } from "node:fs";
import { Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../../domain/errors/app-error";
import { InspectionUseCases, UserUseCases, AuthUseCases } from "../../application/use-cases/use-cases";
import { LocalPhotoStorage, inferMimeType } from "../../infrastructure/storage/local-photo-storage";
import { config } from "../../config/env";
import {
  createInspectionSchema,
  createUserSchema,
  listInspectionsQuerySchema,
  loginSchema,
  parsePositiveId,
  updateProfileSchema,
} from "../validators/schemas";

export class ApiController {
  constructor(
    private readonly auth: AuthUseCases,
    private readonly users: UserUseCases,
    private readonly inspections: InspectionUseCases,
    private readonly storage: LocalPhotoStorage,
  ) {}

  login = async (request: Request, response: Response): Promise<void> => {
    const body = loginSchema.parse(request.body);
    response.status(200).json(await this.auth.login(body.email, body.password));
  };

  createUser = async (request: Request, response: Response): Promise<void> => {
    const body = createUserSchema.parse(request.body);
    response.status(201).json(await this.users.create({
      fullName: body.nombre_completo,
      email: body.email,
      password: body.password,
      phone: body.telefono,
      position: body.cargo,
      assignedZone: body.zona_asignada,
    }));
  };

  getProfile = async (request: Request, response: Response): Promise<void> => {
    response.status(200).json(await this.users.getProfile(this.requireUserId(request)));
  };

  updateProfile = async (request: Request, response: Response): Promise<void> => {
    const body = updateProfileSchema.parse(request.body);
    response.status(200).json(await this.users.updateProfile(this.requireUserId(request), {
      fullName: body.nombre_completo,
      phone: body.telefono,
      position: body.cargo,
      assignedZone: body.zona_asignada,
    }));
  };

  getTypes = async (_request: Request, response: Response): Promise<void> => {
    response.status(200).json(await this.inspections.catalog());
  };

  createInspection = async (request: Request, response: Response): Promise<void> => {
    const body = createInspectionSchema.parse(request.body);
    const files = Array.isArray(request.files) ? request.files : [];
    const created = await this.inspections.create(this.requireUserId(request), {
      siteName: body.nombre_sitio,
      inspectionTypeId: body.tipo_inspeccion_id,
      inspectionDate: body.fecha_inspeccion,
      status: body.estado,
      severity: body.severidad,
      observations: body.observaciones,
      requiresFollowUp: body.requiere_seguimiento,
      followUpDate: body.fecha_seguimiento,
    }, files.map((file) => ({
      path: file.path,
      originalname: file.originalname,
      mimetype: file.mimetype,
    })));
    response.status(201).json(created);
  };

  listInspections = async (request: Request, response: Response): Promise<void> => {
    const query = listInspectionsQuerySchema.parse(request.query);
    response.status(200).json(await this.inspections.list(this.requireUserId(request), query.estado));
  };

  getInspection = async (request: Request, response: Response): Promise<void> => {
    response.status(200).json(await this.inspections.get(this.requireUserId(request), this.requireId(request.params.id)));
  };

  deleteInspection = async (request: Request, response: Response): Promise<void> => {
    await this.inspections.delete(this.requireUserId(request), this.requireId(request.params.id));
    response.status(200).json({ mensaje: "Inspección eliminada." });
  };

  getMedia = async (request: Request, response: Response): Promise<void> => {
    const identifier = z.string().uuid().parse(request.params.identificador);
    const photo = await this.inspections.getMedia(this.requireUserId(request), identifier);
    response.setHeader("Content-Type", inferMimeType(photo.filename));
    response.setHeader("Cache-Control", "private, no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    const stream = createReadStream(this.storage.getPhysicalPath(photo.filename));
    stream.on("error", (error) => {
      console.error("Falló la lectura de una fotografía autorizada.", { photoId: photo.id, error });
      if (!response.headersSent) {
        response.status(404).json({ error: { codigo: "NOT_FOUND", mensaje: "La fotografía no existe o no está disponible." } });
      } else {
        response.destroy(error);
      }
    });
    stream.pipe(response);
  };

  private requireUserId(request: Request): number {
    if (!request.authenticatedUserId) throw new AppError(401, "UNAUTHORIZED", "Autenticación ausente o inválida.");
    return request.authenticatedUserId;
  }

  private requireId(value: string | string[] | undefined): number {
    const id = typeof value === "string" ? parsePositiveId(value) : null;
    if (!id) throw new AppError(400, "BAD_REQUEST", "El identificador no es válido.");
    return id;
  }
}
