import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { config } from "../src/config/env";
import { sequelize } from "../src/infrastructure/database/connection";
import { runMigrations } from "../src/infrastructure/database/run-migrations";
import { seedInspectionTypes } from "../src/infrastructure/database/seeders/inspection-types";
import { SequelizeInspectionRepository, SequelizeUserRepository } from "../src/infrastructure/repositories/sequelize-repositories";
import { InspectionTypeModel } from "../src/infrastructure/models";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const integration = testDatabaseUrl ? describe : describe.skip;

integration("PostgreSQL integration safety", () => {
  beforeAll(async () => {
    const databaseName = new URL(testDatabaseUrl!).pathname.replace(/^\//, "");
    if (!databaseName.toLowerCase().endsWith("_test")) {
      throw new Error("TEST_DATABASE_URL debe apuntar a una base cuyo nombre termine en _test; se cancelan pruebas destructivas.");
    }
    if (config.databaseUrl !== testDatabaseUrl) {
      throw new Error("La conexión Sequelize de pruebas no apunta a TEST_DATABASE_URL.");
    }
    await sequelize.authenticate();
    await runMigrations();
    await sequelize.query("TRUNCATE TABLE fotografias, inspecciones, tipos_inspeccion, usuarios RESTART IDENTITY CASCADE");
    await sequelize.query("ALTER SEQUENCE inspection_code_seq RESTART WITH 1");
    await seedInspectionTypes();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  it("generates unique global inspection codes under concurrent PostgreSQL requests", async () => {
    const users = new SequelizeUserRepository();
    const inspections = new SequelizeInspectionRepository();
    const user = await users.create({
      fullName: "Prueba de integración",
      email: "integration@example.com",
      passwordHash: "not-a-real-password-hash",
      phone: "5555-0101",
      position: "Inspector",
      assignedZone: "Zona de pruebas",
      active: true,
    });
    const secondUser = await users.create({
      fullName: "Segundo inspector de integración",
      email: "integration2@example.com",
      passwordHash: "not-a-real-password-hash",
      phone: "5555-0102",
      position: "Inspector",
      assignedZone: "Otra zona de pruebas",
      active: true,
    });
    const type = await InspectionTypeModel.findOne({ where: { activo: true } });
    if (!type) throw new Error("El seeder no creó tipos para la prueba.");
    const submissions = Array.from({ length: 20 }, (_, index) =>
      inspections.create(index % 2 === 0 ? user.id : secondUser.id, {
        inspectionTypeId: Number(type.id),
        siteName: `Sitio prueba ${index}`,
        inspectionDate: "2026-12-01",
        status: "Conforme",
        severity: null,
        observations: null,
        requiresFollowUp: false,
        followUpDate: null,
      }, [{
        filename: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}.jpg`,
        url: `http://localhost:3000/media/00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      }], config.inspectionCodePrefix),
    );
    const created = await Promise.all(submissions);
    const codes = created.map((inspection) => inspection.code);
    expect(new Set(codes).size).toBe(20);
    expect(codes.sort()).toEqual(Array.from({ length: 20 }, (_, index) => `INS-3330-${String(index + 1).padStart(3, "0")}`));
  });
});
