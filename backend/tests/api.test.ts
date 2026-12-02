import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { AuthUseCases, InspectionUseCases, UserUseCases } from "../src/application/use-cases/use-cases";
import { Inspection, InspectionPhoto, NewInspection } from "../src/domain/entities/inspection";
import { InspectionType } from "../src/domain/entities/inspection-type";
import { User } from "../src/domain/entities/user";
import {
  InspectionRepository,
  InspectionTypeRepository,
  NewPhoto,
  PasswordHasher,
  PhotoStorage,
  TokenService,
  UserRepository,
} from "../src/domain/interfaces/repositories";
import { formatInspectionCode } from "../src/domain/services/inspection-code";
import { businessDateNow } from "../src/domain/services/calendar-date";
import { AppError } from "../src/domain/errors/app-error";
import { config } from "../src/config/env";
import { LocalPhotoStorage } from "../src/infrastructure/storage/local-photo-storage";
import { ApiController } from "../src/presentation/controllers/api-controller";
import { errorHandler } from "../src/presentation/middlewares/error-handler";
import { createApiRouter } from "../src/presentation/routes/api-routes";

function makeUser(id: number, active = true): User {
  return {
    id,
    fullName: `Inspector ${id}`,
    email: `inspector${id}@example.com`,
    passwordHash: "hashed:secret123",
    phone: "5555-0101",
    position: "Inspector",
    assignedZone: "Zona 1",
    active,
    createdAt: new Date("2026-11-20T14:30:00.000Z"),
    updatedAt: new Date("2026-11-20T14:30:00.000Z"),
  };
}

class MemoryUsers implements UserRepository {
  records = new Map<number, User>([[7, makeUser(7)], [9, makeUser(9)]]);
  nextId = 10;

  async findByEmail(email: string): Promise<User | null> {
    return [...this.records.values()].find((user) => user.email === email) ?? null;
  }
  async findById(id: number): Promise<User | null> {
    return this.records.get(id) ?? null;
  }
  async create(input: Omit<User, "id" | "createdAt" | "updatedAt">): Promise<User> {
    const user: User = { ...input, id: this.nextId++, createdAt: new Date(), updatedAt: new Date() };
    this.records.set(user.id, user);
    return user;
  }
  async updateProfile(id: number, input: Pick<User, "fullName" | "phone" | "position" | "assignedZone">): Promise<User | null> {
    const current = this.records.get(id);
    if (!current) return null;
    const updated = { ...current, ...input, updatedAt: new Date() };
    this.records.set(id, updated);
    return updated;
  }
}

class MemoryTypes implements InspectionTypeRepository {
  records: InspectionType[] = [{ id: 1, name: "Seguridad", description: "Tipo de prueba", active: true }];
  async findActive(): Promise<InspectionType[]> {
    return this.records.filter((type) => type.active);
  }
  async existsActive(id: number): Promise<boolean> {
    return this.records.some((type) => type.id === id && type.active);
  }
}

class MemoryInspections implements InspectionRepository {
  records: Inspection[] = [];
  photos: InspectionPhoto[] = [];
  nextSequence = 1;
  lastList: { userId: number; status?: Inspection["status"] } | null = null;
  failDelete = false;

  async create(userId: number, input: NewInspection, photos: NewPhoto[], prefix: string): Promise<Inspection> {
    const inspection: Inspection = {
      id: this.records.length + 1,
      userId,
      inspectionTypeId: input.inspectionTypeId,
      code: formatInspectionCode(prefix, this.nextSequence++),
      siteName: input.siteName,
      inspectionDate: input.inspectionDate,
      status: input.status,
      severity: input.severity,
      observations: input.observations,
      requiresFollowUp: input.requiresFollowUp,
      followUpDate: input.followUpDate,
      createdAt: new Date(),
      updatedAt: new Date(),
      inspectionType: { id: 1, name: "Seguridad", description: "Tipo de prueba", active: true },
      photos: photos.map((photo, index) => ({
        id: this.photos.length + index + 1,
        inspectionId: this.records.length + 1,
        url: photo.url,
        filename: photo.filename,
        createdAt: new Date(),
      })),
    };
    this.records.push(inspection);
    this.photos.push(...inspection.photos);
    return inspection;
  }
  async listOwned(userId: number, status?: Inspection["status"]): Promise<Inspection[]> {
    this.lastList = { userId, status };
    return this.records.filter((item) => item.userId === userId && (!status || item.status === status));
  }
  async findOwned(userId: number, id: number): Promise<Inspection | null> {
    return this.records.find((item) => item.id === id && item.userId === userId) ?? null;
  }
  async findOwnedPhoto(userId: number, identifier: string): Promise<InspectionPhoto | null> {
    return this.photos.find((photo) => {
      const owner = this.records.find((inspection) => inspection.id === photo.inspectionId)?.userId;
      return owner === userId && photo.filename.startsWith(`${identifier}.`);
    }) ?? null;
  }
  async deleteOwnedTransaction(
    userId: number,
    id: number,
    beforeDelete: (photos: InspectionPhoto[]) => Promise<void>,
  ): Promise<InspectionPhoto[] | null> {
    const inspection = this.records.find((item) => item.id === id && item.userId === userId);
    if (!inspection) return null;
    await beforeDelete(inspection.photos);
    if (this.failDelete) throw new Error("database transaction failed");
    this.records = this.records.filter((item) => item.id !== id);
    this.photos = this.photos.filter((photo) => photo.inspectionId !== id);
    return inspection.photos;
  }
}

const hasher: PasswordHasher = {
  hash: async (password) => `hashed:${password}`,
  compare: async (password, hash) => hash === `hashed:${password}`,
};

const tokens: TokenService = {
  sign: () => "valid-token",
  verify: (token) => {
    if (token === "valid-token") return 7;
    if (token === "other-token") return 9;
    throw new AppError(401, "UNAUTHORIZED", "Autenticación ausente o inválida.");
  },
  getExpirationSeconds: () => 3600,
};

let users: MemoryUsers;
let types: MemoryTypes;
let inspections: MemoryInspections;
let storage: LocalPhotoStorage;
let api: express.Express;

function nextDay(date: string): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + 1);
  return parsed.toISOString().slice(0, 10);
}

const validInspectionFields = (date: string) => ({
  nombre_sitio: "Mercado Central",
  tipo_inspeccion_id: "1",
  fecha_inspeccion: date,
  estado: "Conforme",
  requiere_seguimiento: "false",
});

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x02, 0xff, 0xd9]);

beforeAll(async () => {
  users = new MemoryUsers();
  types = new MemoryTypes();
  inspections = new MemoryInspections();
  storage = new LocalPhotoStorage();
  await storage.initialize();
  const authUseCases = new AuthUseCases(users, hasher, tokens);
  const userUseCases = new UserUseCases(users, hasher);
  const inspectionUseCases = new InspectionUseCases(inspections, types, storage);
  const controller = new ApiController(authUseCases, userUseCases, inspectionUseCases, storage);
  api = express();
  api.use(express.json());
  api.use(createApiRouter(controller, tokens, users, storage));
  api.use(errorHandler);
});

afterAll(async () => {
  await rm(config.uploadDir, { recursive: true, force: true });
});

beforeEach(() => {
  users = new MemoryUsers();
  types = new MemoryTypes();
  inspections = new MemoryInspections();
  const authUseCases = new AuthUseCases(users, hasher, tokens);
  const userUseCases = new UserUseCases(users, hasher);
  const inspectionUseCases = new InspectionUseCases(inspections, types, storage);
  const controller = new ApiController(authUseCases, userUseCases, inspectionUseCases, storage);
  api = express();
  api.use(express.json());
  api.use(createApiRouter(controller, tokens, users, storage));
  api.use(errorHandler);
});

describe("InspectaApp API routes", () => {
  it("authenticates active users and rejects incorrect credentials", async () => {
    users.records.set(8, makeUser(8, false));
    const valid = await request(api).post("/auth/login").send({ email: "inspector7@example.com", password: "secret123" });
    expect(valid.status).toBe(200);
    expect(valid.body.access_token).toBe("valid-token");
    expect(valid.body.usuario.password_hash).toBeUndefined();
    const invalid = await request(api).post("/auth/login").send({ email: "inspector7@example.com", password: "wrong" });
    expect(invalid.status).toBe(401);
    const inactive = await request(api).post("/auth/login").send({ email: "inspector8@example.com", password: "secret123" });
    expect(inactive.status).toBe(401);
  });

  it("protects the profile and updates only its four permitted fields", async () => {
    expect((await request(api).get("/perfil")).status).toBe(401);
    const profile = await request(api).get("/perfil").set("Authorization", "Bearer valid-token");
    expect(profile.status).toBe(200);
    const updated = await request(api).put("/perfil").set("Authorization", "Bearer valid-token").send({
      nombre_completo: "Ana Actualizada",
      telefono: "5555-0102",
      cargo: "Inspectora",
      zona_asignada: "Zona 2",
    });
    expect(updated.status).toBe(200);
    expect(updated.body.email).toBe("inspector7@example.com");
    expect(updated.body.nombre_completo).toBe("Ana Actualizada");
    const invalid = await request(api).put("/perfil").set("Authorization", "Bearer valid-token").send({
      nombre_completo: "Ana",
      telefono: "1",
      cargo: "Inspectora",
      zona_asignada: "Zona 2",
      email: "cambio@example.com",
    });
    expect(invalid.status).toBe(422);
  });

  it("requires JWT on every private functional route and media resource", async () => {
    const date = businessDateNow();
    const protectedRequests = [
      request(api).get("/tipos-inspeccion"),
      request(api).put("/perfil").send({
        nombre_completo: "Ana",
        telefono: "5555-0102",
        cargo: "Inspectora",
        zona_asignada: "Zona 2",
      }),
      request(api).post("/inspecciones").field(validInspectionFields(date)),
      request(api).get("/inspecciones"),
      request(api).get("/inspecciones/1"),
      request(api).delete("/inspecciones/1"),
      request(api).get("/media/00000000-0000-4000-8000-000000000000"),
    ];
    const responses = await Promise.all(protectedRequests);
    expect(responses.map((response) => response.status)).toEqual(Array(7).fill(401));
  });

  it("requires the administrative key and creates users without returning password hashes", async () => {
    const payload = {
      nombre_completo: "Nueva Inspectora",
      email: "nueva@example.com",
      password: "securepass8",
      telefono: "5555-0103",
      cargo: "Inspectora",
      zona_asignada: "Zona 3",
    };
    expect((await request(api).post("/usuarios").send(payload)).status).toBe(403);
    const created = await request(api).post("/usuarios")
      .set("X-ADMIN-KEY", "test-only-admin-key")
      .send(payload);
    expect(created.status).toBe(201);
    expect(created.body.password_hash).toBeUndefined();
    expect((await request(api).post("/usuarios").set("X-ADMIN-KEY", "test-only-admin-key").send(payload)).status).toBe(409);
  });

  it("returns active inspection types and filters only the authenticated inspector's inspections", async () => {
    types.records.push({ id: 2, name: "Inactivo", description: null, active: false });
    expect((await request(api).get("/tipos-inspeccion").set("Authorization", "Bearer valid-token")).body).toHaveLength(1);
    const date = businessDateNow();
    const create = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field(validInspectionFields(date))
      .attach("fotografias", jpeg, { filename: "evidence.jpg", contentType: "image/jpeg" });
    expect(create.status).toBe(201);
    expect(create.body.codigo).toBe("INS-3330-001");
    expect(create.body.usuario_id).toBe(7);
    const list = await request(api).get("/inspecciones?estado=Conforme").set("Authorization", "Bearer valid-token");
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(inspections.lastList).toEqual({ userId: 7, status: "Conforme" });
    expect((await request(api).get("/inspecciones").set("Authorization", "Bearer valid-token")).status).toBe(200);
    expect(inspections.lastList).toEqual({ userId: 7, status: undefined });
  });

  it("rejects invalid photo signatures and critical inspections with fewer than two photos", async () => {
    const date = businessDateNow();
    const badImage = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field(validInspectionFields(date))
      .attach("fotografias", Buffer.from("not-an-image"), { filename: "bad.jpg", contentType: "image/jpeg" });
    expect(badImage.status).toBe(422);
    const critical = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field({
        ...validInspectionFields(date),
        estado: "No conforme",
        severidad: "Crítica",
        observaciones: "Se requiere corregir esta condición.",
        requiere_seguimiento: "true",
        fecha_seguimiento: nextDay(date),
      })
      .attach("fotografias", jpeg, { filename: "one.jpg", contentType: "image/jpeg" });
    expect(critical.status).toBe(422);
  });

  it("rejects future inspection dates and generates consecutive global codes", async () => {
    const date = businessDateNow();
    const future = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field(validInspectionFields(nextDay(date)))
      .attach("fotografias", jpeg, { filename: "future.jpg", contentType: "image/jpeg" });
    expect(future.status).toBe(422);

    const first = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field(validInspectionFields(date))
      .attach("fotografias", jpeg, { filename: "first.jpg", contentType: "image/jpeg" });
    const second = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field({ ...validInspectionFields(date), estado: "No conforme", severidad: "Baja", observaciones: "Observación de prueba suficientemente larga." })
      .attach("fotografias", jpeg, { filename: "second.jpg", contentType: "image/jpeg" });
    expect(first.body.codigo).toBe("INS-3330-001");
    expect(second.body.codigo).toBe("INS-3330-002");
  });

  it("hides inspections not owned by the authenticated user", async () => {
    const date = businessDateNow();
    const created = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field(validInspectionFields(date))
      .attach("fotografias", jpeg, { filename: "owned.jpg", contentType: "image/jpeg" });
    const id = created.body.id as number;
    expect((await request(api).get(`/inspecciones/${id}`).set("Authorization", "Bearer valid-token")).status).toBe(200);
    expect((await request(api).get(`/inspecciones/${id}`).set("Authorization", "Bearer other-token")).status).toBe(404);
  });

  it("streams a photo only with a valid JWT and matching inspection ownership", async () => {
    const date = businessDateNow();
    const created = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field(validInspectionFields(date))
      .attach("fotografias", jpeg, { filename: "media.jpg", contentType: "image/jpeg" });
    const photoUrl = new URL(created.body.fotografias[0].url);
    const mediaPath = photoUrl.pathname;
    expect((await request(api).get(mediaPath)).status).toBe(401);
    const allowed = await request(api).get(mediaPath).set("Authorization", "Bearer valid-token");
    expect(allowed.status).toBe(200);
    expect(allowed.headers["content-type"]).toContain("image/jpeg");
    expect(allowed.body).toEqual(jpeg);
    expect((await request(api).get(mediaPath).set("Authorization", "Bearer other-token")).status).toBe(404);
  });

  it("restores quarantined files when the database deletion transaction fails", async () => {
    const date = businessDateNow();
    const created = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field(validInspectionFields(date))
      .attach("fotografias", jpeg, { filename: "restore.jpg", contentType: "image/jpeg" });
    const file = created.body.fotografias[0].nombre_archivo as string;
    const originalPath = storage.getPhysicalPath(file);
    inspections.failDelete = true;
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const deleted = await request(api).delete(`/inspecciones/${created.body.id}`).set("Authorization", "Bearer valid-token");
    expect(deleted.status).toBe(500);
    expect(await readFile(originalPath)).toEqual(jpeg);
    errorLog.mockRestore();
  });

  it("deletes the database inspection and physical photo when both steps succeed", async () => {
    const date = businessDateNow();
    const created = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field(validInspectionFields(date))
      .attach("fotografias", jpeg, { filename: "delete.jpg", contentType: "image/jpeg" });
    const file = created.body.fotografias[0].nombre_archivo as string;
    const originalPath = storage.getPhysicalPath(file);
    expect((await request(api).delete(`/inspecciones/${created.body.id}`).set("Authorization", "Bearer other-token")).status).toBe(404);
    const deleted = await request(api).delete(`/inspecciones/${created.body.id}`).set("Authorization", "Bearer valid-token");
    expect(deleted.status).toBe(200);
    expect(inspections.records).toHaveLength(0);
    await expect(readFile(originalPath)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("returns 200 after PostgreSQL deletion even when quarantined-file cleanup is pending", async () => {
    const date = businessDateNow();
    const created = await request(api).post("/inspecciones")
      .set("Authorization", "Bearer valid-token")
      .field(validInspectionFields(date))
      .attach("fotografias", jpeg, { filename: "quarantine.jpg", contentType: "image/jpeg" });
    vi.spyOn(storage, "purgeQuarantine").mockRejectedValueOnce(new Error("disk cleanup failed"));
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const deleted = await request(api).delete(`/inspecciones/${created.body.id}`).set("Authorization", "Bearer valid-token");
    expect(deleted.status).toBe(200);
    expect(deleted.body.mensaje).toBe("Inspección eliminada.");
    expect(errorLog).toHaveBeenCalled();
    errorLog.mockRestore();
    vi.restoreAllMocks();
  });
});
