import {
  CreationOptional,
  DataTypes,
  InferAttributes,
  InferCreationAttributes,
  Model,
  NonAttribute,
} from "sequelize";
import { sequelize } from "../database/connection";

export class UserModel extends Model<InferAttributes<UserModel>, InferCreationAttributes<UserModel>> {
  declare id: CreationOptional<number>;
  declare nombre_completo: string;
  declare email: string;
  declare password_hash: string;
  declare telefono: string;
  declare cargo: string;
  declare zona_asignada: string;
  declare activo: CreationOptional<boolean>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
  declare inspecciones?: NonAttribute<InspectionModel[]>;
}

export class InspectionTypeModel extends Model<InferAttributes<InspectionTypeModel>, InferCreationAttributes<InspectionTypeModel>> {
  declare id: CreationOptional<number>;
  declare nombre: string;
  declare descripcion: string | null;
  declare activo: CreationOptional<boolean>;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
}

export class InspectionModel extends Model<InferAttributes<InspectionModel>, InferCreationAttributes<InspectionModel>> {
  declare id: CreationOptional<number>;
  declare usuario_id: number;
  declare tipo_inspeccion_id: number;
  declare codigo: string;
  declare nombre_sitio: string;
  declare fecha_inspeccion: string;
  declare estado: "Conforme" | "No conforme";
  declare severidad: "Baja" | "Media" | "Alta" | "Crítica" | null;
  declare observaciones: string | null;
  declare requiere_seguimiento: boolean;
  declare fecha_seguimiento: string | null;
  declare created_at: CreationOptional<Date>;
  declare updated_at: CreationOptional<Date>;
  declare usuario?: NonAttribute<UserModel>;
  declare tipo_inspeccion?: NonAttribute<InspectionTypeModel>;
  declare fotografias?: NonAttribute<PhotoModel[]>;
}

export class PhotoModel extends Model<InferAttributes<PhotoModel>, InferCreationAttributes<PhotoModel>> {
  declare id: CreationOptional<number>;
  declare inspeccion_id: number;
  declare url: string;
  declare nombre_archivo: string;
  declare fecha_creacion: CreationOptional<Date>;
  declare inspeccion?: NonAttribute<InspectionModel>;
}

UserModel.init({
  id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
  nombre_completo: { type: DataTypes.STRING(150), allowNull: false },
  email: { type: DataTypes.STRING(254), allowNull: false },
  password_hash: { type: DataTypes.STRING(255), allowNull: false },
  telefono: { type: DataTypes.STRING(30), allowNull: false },
  cargo: { type: DataTypes.STRING(100), allowNull: false },
  zona_asignada: { type: DataTypes.STRING(120), allowNull: false },
  activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  created_at: { type: DataTypes.DATE, allowNull: false },
  updated_at: { type: DataTypes.DATE, allowNull: false },
}, { sequelize, tableName: "usuarios", timestamps: true, createdAt: "created_at", updatedAt: "updated_at" });

InspectionTypeModel.init({
  id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
  nombre: { type: DataTypes.STRING(100), allowNull: false, unique: true },
  descripcion: { type: DataTypes.TEXT, allowNull: true },
  activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  created_at: { type: DataTypes.DATE, allowNull: false },
  updated_at: { type: DataTypes.DATE, allowNull: false },
}, { sequelize, tableName: "tipos_inspeccion", timestamps: true, createdAt: "created_at", updatedAt: "updated_at" });

InspectionModel.init({
  id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
  usuario_id: { type: DataTypes.BIGINT, allowNull: false },
  tipo_inspeccion_id: { type: DataTypes.BIGINT, allowNull: false },
  codigo: { type: DataTypes.STRING(12), allowNull: false, unique: true },
  nombre_sitio: { type: DataTypes.STRING(60), allowNull: false },
  fecha_inspeccion: { type: DataTypes.DATEONLY, allowNull: false },
  estado: { type: DataTypes.STRING(20), allowNull: false },
  severidad: { type: DataTypes.STRING(10), allowNull: true },
  observaciones: { type: DataTypes.TEXT, allowNull: true },
  requiere_seguimiento: { type: DataTypes.BOOLEAN, allowNull: false },
  fecha_seguimiento: { type: DataTypes.DATEONLY, allowNull: true },
  created_at: { type: DataTypes.DATE, allowNull: false },
  updated_at: { type: DataTypes.DATE, allowNull: false },
}, { sequelize, tableName: "inspecciones", timestamps: true, createdAt: "created_at", updatedAt: "updated_at" });

PhotoModel.init({
  id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
  inspeccion_id: { type: DataTypes.BIGINT, allowNull: false },
  url: { type: DataTypes.TEXT, allowNull: false, unique: true },
  nombre_archivo: { type: DataTypes.STRING(255), allowNull: false, unique: true },
  fecha_creacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, { sequelize, tableName: "fotografias", timestamps: false });

UserModel.hasMany(InspectionModel, { foreignKey: "usuario_id", as: "inspecciones" });
InspectionModel.belongsTo(UserModel, { foreignKey: "usuario_id", as: "usuario" });
InspectionTypeModel.hasMany(InspectionModel, { foreignKey: "tipo_inspeccion_id", as: "inspecciones" });
InspectionModel.belongsTo(InspectionTypeModel, { foreignKey: "tipo_inspeccion_id", as: "tipo_inspeccion" });
InspectionModel.hasMany(PhotoModel, { foreignKey: "inspeccion_id", as: "fotografias" });
PhotoModel.belongsTo(InspectionModel, { foreignKey: "inspeccion_id", as: "inspeccion" });
