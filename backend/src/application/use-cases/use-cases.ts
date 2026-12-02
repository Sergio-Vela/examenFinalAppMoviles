import { Inspection, InspectionStatus, NewInspection } from "../../domain/entities/inspection";
import { PublicUser, toPublicUser, User } from "../../domain/entities/user";
import { InspectionRepository, InspectionTypeRepository, NewPhoto, PasswordHasher, PhotoStorage, TokenService, UserRepository } from "../../domain/interfaces/repositories";
import { assertInspectionDate, isValidCalendarDate } from "../../domain/services/calendar-date";
import { validateInspectionRules } from "../../domain/services/inspection-rules";
import { AppError } from "../../domain/errors/app-error";
import { config } from "../../config/env";

function isUniqueEmailError(error: unknown): boolean {
  return (error as { original?: { code?: string }; name?: string }).original?.code === "23505" ||
    (error as { name?: string }).name === "SequelizeUniqueConstraintError";
}

export class AuthUseCases {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async login(email: string, password: string): Promise<{
    access_token: string;
    token_type: "Bearer";
    expires_in: number;
    usuario: Record<string, unknown>;
  }> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user || !user.active || !(await this.passwords.compare(password, user.passwordHash))) {
      throw new AppError(401, "INVALID_CREDENTIALS", "Correo o contraseña incorrectos.");
    }
    return {
      access_token: this.tokens.sign(user.id),
      token_type: "Bearer",
      expires_in: this.tokens.getExpirationSeconds(),
      usuario: serializeUser(toPublicUser(user)),
    };
  }
}

export class UserUseCases {
  constructor(private readonly users: UserRepository, private readonly passwords: PasswordHasher) {}

  async create(input: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    position: string;
    assignedZone: string;
  }): Promise<Record<string, unknown>> {
    const email = input.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) {
      throw new AppError(409, "EMAIL_ALREADY_EXISTS", "Ya existe una cuenta con ese correo.");
    }
    const passwordHash = await this.passwords.hash(input.password);
    try {
      const user = await this.users.create({
        fullName: input.fullName.trim(),
        email,
        passwordHash,
        phone: input.phone.trim(),
        position: input.position.trim(),
        assignedZone: input.assignedZone.trim(),
        active: true,
      });
      return serializeUser(toPublicUser(user));
    } catch (error) {
      if (isUniqueEmailError(error)) {
        throw new AppError(409, "EMAIL_ALREADY_EXISTS", "Ya existe una cuenta con ese correo.");
      }
      throw error;
    }
  }

  async getProfile(userId: number): Promise<Record<string, unknown>> {
    const user = await this.users.findById(userId);
    if (!user) throw new AppError(404, "NOT_FOUND", "El usuario no existe.");
    return serializeUser(toPublicUser(user));
  }

  async updateProfile(
    userId: number,
    input: Pick<User, "fullName" | "phone" | "position" | "assignedZone">,
  ): Promise<Record<string, unknown>> {
    const user = await this.users.updateProfile(userId, {
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      position: input.position.trim(),
      assignedZone: input.assignedZone.trim(),
    });
    if (!user) throw new AppError(404, "NOT_FOUND", "El usuario no existe.");
    return serializeUser(toPublicUser(user));
  }
}

export class InspectionUseCases {
  constructor(
    private readonly inspections: InspectionRepository,
    private readonly types: InspectionTypeRepository,
    private readonly storage: PhotoStorage,
  ) {}

  async catalog(): Promise<Array<Record<string, unknown>>> {
    const types = await this.types.findActive();
    return types.map((type) => ({
      id: type.id,
      nombre: type.name,
      descripcion: type.description,
      activo: type.active,
    }));
  }

  async create(
    userId: number,
    input: NewInspection,
    uploaded: Array<{ path: string; originalname: string; mimetype: string }>,
  ): Promise<Record<string, unknown>> {
    assertInspectionDate(input.inspectionDate);
    if (input.followUpDate && !isValidCalendarDate(input.followUpDate)) {
      throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
        fecha_seguimiento: "Debe ser una fecha válida con formato YYYY-MM-DD.",
      });
    }
    validateInspectionRules(input, uploaded);
    if (!(await this.types.existsActive(input.inspectionTypeId))) {
      throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
        tipo_inspeccion_id: "El tipo de inspección no existe o no está activo.",
      });
    }

    const normalizedInput = {
      ...input,
      siteName: input.siteName.trim(),
      observations: input.observations?.trim() || null,
    };
    const savedPhotos = await this.storage.commitTemporary(uploaded);
    let inspection: Inspection;
    try {
      inspection = await this.inspections.create(userId, normalizedInput, savedPhotos, config.inspectionCodePrefix);
    } catch (error) {
      try {
        await this.storage.removeCommitted(savedPhotos);
      } catch (cleanupError) {
        console.error("Falló la limpieza de imágenes tras no poder crear la inspección.", cleanupError);
      }
      throw error;
    }
    return serializeInspection(inspection);
  }

  async list(userId: number, status?: InspectionStatus): Promise<Array<Record<string, unknown>>> {
    const inspections = await this.inspections.listOwned(userId, status);
    return inspections.map((inspection) => serializeInspection(inspection, true));
  }

  async get(userId: number, id: number): Promise<Record<string, unknown>> {
    const inspection = await this.inspections.findOwned(userId, id);
    if (!inspection) throw new AppError(404, "NOT_FOUND", "La inspección no existe o no está disponible.");
    return serializeInspection(inspection);
  }

  async delete(userId: number, id: number): Promise<void> {
    let quarantinePaths: string[] = [];
    let filenames: string[] = [];
    try {
      const deletedPhotos = await this.inspections.deleteOwnedTransaction(userId, id, async (photos) => {
        filenames = photos.map((photo) => photo.filename);
        quarantinePaths = await this.storage.moveToQuarantine(photos);
      });
      if (!deletedPhotos) throw new AppError(404, "NOT_FOUND", "La inspección no existe o no está disponible.");
    } catch (error) {
      if (quarantinePaths.length) {
        try {
          await this.storage.restoreFromQuarantine(quarantinePaths);
        } catch (restoreError) {
          console.error("Falló la restauración de fotografías tras revertirse la eliminación.", {
            inspectionId: id,
            filenames,
            error: restoreError,
          });
          throw new AppError(500, "STORAGE_COMPENSATION_FAILED", "No se pudo completar la restauración de las fotografías.");
        }
      }
      throw error;
    }

    try {
      await this.storage.purgeQuarantine(quarantinePaths);
    } catch (error) {
      console.error("Incidente pendiente: PostgreSQL confirmó la eliminación, pero falló la limpieza de cuarentena.", {
        inspectionId: id,
        filenames,
        error,
      });
    }
  }

  async getMedia(userId: number, identifier: string) {
    const photo = await this.inspections.findOwnedPhoto(userId, identifier);
    if (!photo) throw new AppError(404, "NOT_FOUND", "La fotografía no existe o no está disponible.");
    return photo;
  }
}

export function serializeUser(user: PublicUser): Record<string, unknown> {
  return {
    id: user.id,
    nombre_completo: user.fullName,
    email: user.email,
    telefono: user.phone,
    cargo: user.position,
    zona_asignada: user.assignedZone,
    activo: user.active,
    created_at: user.createdAt.toISOString(),
    updated_at: user.updatedAt.toISOString(),
  };
}

function serializeInspection(inspection: Inspection, compact = false): Record<string, unknown> {
  const result: Record<string, unknown> = {
    id: inspection.id,
    codigo: inspection.code,
    nombre_sitio: inspection.siteName,
    fecha_inspeccion: inspection.inspectionDate,
    estado: inspection.status,
    severidad: inspection.severity,
    tipo_inspeccion: inspection.inspectionType
      ? { id: inspection.inspectionType.id, nombre: inspection.inspectionType.name }
      : undefined,
    fotografias: inspection.photos.map((photo) => compact
      ? { id: photo.id, url: photo.url }
      : {
          id: photo.id,
          url: photo.url,
          nombre_archivo: photo.filename,
          fecha_creacion: photo.createdAt.toISOString(),
        }),
  };
  if (compact) return result;
  return {
    ...result,
    usuario_id: inspection.userId,
    observaciones: inspection.observations,
    requiere_seguimiento: inspection.requiresFollowUp,
    fecha_seguimiento: inspection.followUpDate,
    created_at: inspection.createdAt.toISOString(),
    updated_at: inspection.updatedAt.toISOString(),
  };
}
