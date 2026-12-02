import { Umzug, SequelizeStorage } from "umzug";
import { sequelize } from "./connection";
import * as initialSchema from "./migrations/001-create-inspectaapp";

export async function runMigrations(): Promise<void> {
  const umzug = new Umzug<import("sequelize").QueryInterface>({
    migrations: [{
      name: "001-create-inspectaapp",
      up: async ({ context }) => initialSchema.up({ context }),
      down: async ({ context }) => initialSchema.down({ context }),
    }],
    context: sequelize.getQueryInterface(),
    storage: new SequelizeStorage({ sequelize }),
    logger: console,
  });
  await umzug.up();
}

if (require.main === module) {
  sequelize.authenticate()
    .then(runMigrations)
    .then(() => sequelize.close())
    .catch(async (error: unknown) => {
      console.error("Falló la ejecución de migraciones.", error);
      await sequelize.close();
      process.exitCode = 1;
    });
}
