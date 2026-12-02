import { Op, QueryTypes, Transaction } from "sequelize";
import { Inspection, InspectionPhoto, NewInspection } from "../../domain/entities/inspection";
import { InspectionType } from "../../domain/entities/inspection-type";
import { User } from "../../domain/entities/user";
import { InspectionRepository, InspectionTypeRepository, NewPhoto, UserRepository } from "../../domain/interfaces/repositories";
import { formatInspectionCode } from "../../domain/services/inspection-code";
import { AppError } from "../../domain/errors/app-error";
import { config } from "../../config/env";
import { sequelize } from "../database/connection";
import { InspectionModel, InspectionTypeModel, PhotoModel, UserModel } from "../models";

function asNumber(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) throw new Error("La base de datos devolvió un identificador inválido.");
  return parsed;
}

function toUser(model: UserModel): User {
  return {
    id: asNumber(model.id),
    fullName: model.nombre_completo,
    email: model.email,
    passwordHash: model.password_hash,
    phone: model.telefono,
    position: model.cargo,
    assignedZone: model.zona_asignada,
    active: model.activo,
    createdAt: model.created_at,
    updatedAt: model.updated_at,
  };
}

function toPhoto(model: PhotoModel): InspectionPhoto {
  return {
    id: asNumber(model.id),
    inspectionId: asNumber(model.inspeccion_id),
    url: model.url,
    filename: model.nombre_archivo,
    createdAt: model.fecha_creacion,
  };
}

type InspectionWithRelations = InspectionModel & {
  tipo_inspeccion?: InspectionTypeModel;
  fotografias?: PhotoModel[];
};

function toInspection(model: InspectionModel): Inspection {
  const row = model.get({ plain: true }) as InspectionWithRelations;
  return {
    id: asNumber(row.id),
    userId: asNumber(row.usuario_id),
    inspectionTypeId: asNumber(row.tipo_inspeccion_id),
    code: row.codigo,
    siteName: row.nombre_sitio,
    inspectionDate: row.fecha_inspeccion,
    status: row.estado,
    severity: row.severidad,
    observations: row.observaciones,
    requiresFollowUp: row.requiere_seguimiento,
    followUpDate: row.fecha_seguimiento,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    inspectionType: row.tipo_inspeccion ? {
      id: asNumber(row.tipo_inspeccion.id),
      name: row.tipo_inspeccion.nombre,
      description: row.tipo_inspeccion.descripcion,
      active: row.tipo_inspeccion.activo,
    } : undefined,
    photos: (row.fotografias ?? []).map((photo) => ({
      id: asNumber(photo.id),
      inspectionId: asNumber(photo.inspeccion_id),
      url: photo.url,
      filename: photo.nombre_archivo,
      createdAt: photo.fecha_creacion,
    })),
  };
}

export class SequelizeUserRepository implements UserRepository {
  async findByEmail(email: string): Promise<User | null> {
    const user = await UserModel.findOne({ where: { email } });
    return user ? toUser(user) : null;
  }

  async findById(id: number): Promise<User | null> {
    const user = await UserModel.findByPk(id);
    return user ? toUser(user) : null;
  }

  async create(input: Omit<User, "id" | "createdAt" | "updatedAt">): Promise<User> {
    return toUser(await UserModel.create({
      nombre_completo: input.fullName,
      email: input.email,
      password_hash: input.passwordHash,
      telefono: input.phone,
      cargo: input.position,
      zona_asignada: input.assignedZone,
      activo: input.active,
    }));
  }

  async updateProfile(
    id: number,
    input: Pick<User, "fullName" | "phone" | "position" | "assignedZone">,
  ): Promise<User | null> {
    const [updated] = await UserModel.update({
      nombre_completo: input.fullName,
      telefono: input.phone,
      cargo: input.position,
      zona_asignada: input.assignedZone,
    }, { where: { id } });
    if (!updated) return null;
    return this.findById(id);
  }
}

export class SequelizeInspectionTypeRepository implements InspectionTypeRepository {
  async findActive(): Promise<InspectionType[]> {
    const types = await InspectionTypeModel.findAll({ where: { activo: true }, order: [["nombre", "ASC"]] });
    return types.map((type) => ({
      id: asNumber(type.id),
      name: type.nombre,
      description: type.descripcion,
      active: type.activo,
    }));
  }

  async existsActive(id: number): Promise<boolean> {
    return (await InspectionTypeModel.count({ where: { id, activo: true } })) > 0;
  }
}

export class SequelizeInspectionRepository implements InspectionRepository {
  async create(userId: number, input: NewInspection, photos: NewPhoto[], prefix: string): Promise<Inspection> {
    try {
      return await sequelize.transaction(async (transaction) => {
        const sequenceRows = await sequelize.query<{ value: string }>(
          "SELECT nextval('inspection_code_seq') AS value",
          { transaction, type: QueryTypes.SELECT },
        );
        const sequenceValue = Number(sequenceRows[0]?.value);
        const code = formatInspectionCode(prefix, sequenceValue);
        const inspection = await InspectionModel.create({
          usuario_id: userId,
          tipo_inspeccion_id: input.inspectionTypeId,
          codigo: code,
          nombre_sitio: input.siteName,
          fecha_inspeccion: input.inspectionDate,
          estado: input.status,
          severidad: input.severity,
          observaciones: input.observations,
          requiere_seguimiento: input.requiresFollowUp,
          fecha_seguimiento: input.followUpDate,
        }, { transaction });
        await PhotoModel.bulkCreate(photos.map((photo) => ({
          inspeccion_id: inspection.id,
          url: photo.url,
          nombre_archivo: photo.filename,
        })), { transaction });
        const complete = await InspectionModel.findByPk(inspection.id, {
          include: [
            { model: InspectionTypeModel, as: "tipo_inspeccion" },
            { model: PhotoModel, as: "fotografias" },
          ],
          transaction,
        });
        if (!complete) throw new Error("No se pudo recuperar la inspección recién creada.");
        return toInspection(complete);
      });
    } catch (error) {
      const pgCode = (error as { original?: { code?: string } }).original?.code;
      if (pgCode === "2200H") {
        throw new AppError(422, "INSPECTION_CODE_EXHAUSTED", "Se agotó el rango de códigos de inspección disponible.");
      }
      throw error;
    }
  }

  async listOwned(userId: number, status?: Inspection["status"]): Promise<Inspection[]> {
    const inspections = await InspectionModel.findAll({
      where: { usuario_id: userId, ...(status ? { estado: status } : {}) },
      include: [
        { model: InspectionTypeModel, as: "tipo_inspeccion" },
        { model: PhotoModel, as: "fotografias" },
      ],
      order: [["fecha_inspeccion", "DESC"], ["id", "DESC"]],
    });
    return inspections.map(toInspection);
  }

  async findOwned(userId: number, id: number): Promise<Inspection | null> {
    const inspection = await InspectionModel.findOne({
      where: { id, usuario_id: userId },
      include: [
        { model: InspectionTypeModel, as: "tipo_inspeccion" },
        { model: PhotoModel, as: "fotografias" },
      ],
    });
    return inspection ? toInspection(inspection) : null;
  }

  async findOwnedPhoto(userId: number, identifier: string): Promise<InspectionPhoto | null> {
    const photo = await PhotoModel.findOne({
      where: { nombre_archivo: { [Op.like]: `${identifier}.%` } },
      include: [{
        model: InspectionModel,
        as: "inspeccion",
        where: { usuario_id: userId },
        required: true,
      }],
    });
    return photo ? toPhoto(photo) : null;
  }

  async deleteOwnedTransaction(
    userId: number,
    id: number,
    beforeDelete: (photos: InspectionPhoto[]) => Promise<void>,
  ): Promise<InspectionPhoto[] | null> {
    return sequelize.transaction(async (transaction: Transaction) => {
      const inspection = await InspectionModel.findOne({
        where: { id, usuario_id: userId },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!inspection) return null;
      const photoModels = await PhotoModel.findAll({ where: { inspeccion_id: id }, transaction });
      const photos = photoModels.map(toPhoto);
      await beforeDelete(photos);
      await PhotoModel.destroy({ where: { inspeccion_id: id }, transaction });
      await InspectionModel.destroy({ where: { id, usuario_id: userId }, transaction });
      return photos;
    });
  }
}
