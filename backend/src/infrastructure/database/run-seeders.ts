import { sequelize } from "./connection";
import { seedInspectionTypes } from "./seeders/inspection-types";

async function main(): Promise<void> {
  await sequelize.authenticate();
  await seedInspectionTypes();
  await sequelize.close();
  console.info("Seeders ejecutados correctamente.");
}

main().catch(async (error: unknown) => {
  console.error("Falló la ejecución de seeders.", error);
  await sequelize.close();
  process.exitCode = 1;
});
