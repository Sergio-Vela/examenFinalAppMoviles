import { DataTypes, QueryInterface } from "sequelize";

export async function up({ context }: { context: QueryInterface }): Promise<void> {
  const transaction = await context.sequelize.transaction();
  try {
  await context.sequelize.query("CREATE SEQUENCE inspection_code_seq START 1 MINVALUE 1 MAXVALUE 999 NO CYCLE", { transaction });

  await context.createTable("usuarios", {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    nombre_completo: { type: DataTypes.STRING(150), allowNull: false },
    email: { type: DataTypes.STRING(254), allowNull: false },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    telefono: { type: DataTypes.STRING(30), allowNull: false },
    cargo: { type: DataTypes.STRING(100), allowNull: false },
    zona_asignada: { type: DataTypes.STRING(120), allowNull: false },
    activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, { transaction });
  await context.sequelize.query("CREATE UNIQUE INDEX usuarios_email_lower_uq ON usuarios (LOWER(email))", { transaction });

  await context.createTable("tipos_inspeccion", {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    nombre: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    descripcion: { type: DataTypes.TEXT, allowNull: true },
    activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, { transaction });

  await context.createTable("inspecciones", {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    usuario_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: { model: "usuarios", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },
    tipo_inspeccion_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: { model: "tipos_inspeccion", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "RESTRICT",
    },
    codigo: { type: DataTypes.STRING(12), allowNull: false, unique: true },
    nombre_sitio: { type: DataTypes.STRING(60), allowNull: false },
    fecha_inspeccion: { type: DataTypes.DATEONLY, allowNull: false },
    estado: { type: DataTypes.STRING(20), allowNull: false },
    severidad: { type: DataTypes.STRING(10), allowNull: true },
    observaciones: { type: DataTypes.TEXT, allowNull: true },
    requiere_seguimiento: { type: DataTypes.BOOLEAN, allowNull: false },
    fecha_seguimiento: { type: DataTypes.DATEONLY, allowNull: true },
    created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, { transaction });
  await context.sequelize.query(`
    ALTER TABLE inspecciones
    ADD CONSTRAINT inspecciones_nombre_sitio_length_ck CHECK (char_length(nombre_sitio) BETWEEN 5 AND 60),
    ADD CONSTRAINT inspecciones_estado_ck CHECK (estado IN ('Conforme', 'No conforme')),
    ADD CONSTRAINT inspecciones_severidad_ck CHECK (severidad IS NULL OR severidad IN ('Baja', 'Media', 'Alta', 'Crítica')),
    ADD CONSTRAINT inspecciones_seguimiento_ck CHECK (
      (requiere_seguimiento = TRUE AND fecha_seguimiento IS NOT NULL AND fecha_seguimiento > fecha_inspeccion)
      OR (requiere_seguimiento = FALSE AND fecha_seguimiento IS NULL)
    ),
    ADD CONSTRAINT inspecciones_estado_detalle_ck CHECK (
      (estado = 'Conforme' AND severidad IS NULL)
      OR (estado = 'No conforme' AND severidad IS NOT NULL AND observaciones IS NOT NULL AND char_length(observaciones) >= 20)
    ),
    ADD CONSTRAINT inspecciones_codigo_ck CHECK (codigo ~ '^INS-[0-9]{4}-[0-9]{3}$')
  `, { transaction });

  await context.createTable("fotografias", {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    inspeccion_id: {
      type: DataTypes.BIGINT,
      allowNull: false,
      references: { model: "inspecciones", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "CASCADE",
    },
    url: { type: DataTypes.TEXT, allowNull: false, unique: true },
    nombre_archivo: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    fecha_creacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  }, { transaction });

  await context.addIndex("inspecciones", ["usuario_id", "fecha_inspeccion"], { name: "inspecciones_usuario_fecha_idx", transaction });
  await context.addIndex("inspecciones", ["usuario_id", "estado"], { name: "inspecciones_usuario_estado_idx", transaction });
  await context.addIndex("inspecciones", ["tipo_inspeccion_id"], { name: "inspecciones_tipo_idx", transaction });
  await context.addIndex("fotografias", ["inspeccion_id"], { name: "fotografias_inspeccion_idx", transaction });
  await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

export async function down({ context }: { context: QueryInterface }): Promise<void> {
  const transaction = await context.sequelize.transaction();
  try {
    await context.dropTable("fotografias", { transaction });
    await context.dropTable("inspecciones", { transaction });
    await context.dropTable("tipos_inspeccion", { transaction });
    await context.dropTable("usuarios", { transaction });
    await context.sequelize.query("DROP SEQUENCE IF EXISTS inspection_code_seq", { transaction });
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}
