import { app, photoStorage } from "./app";
import { config } from "./config/env";
import { sequelize } from "./infrastructure/database/connection";

async function start(): Promise<void> {
  await photoStorage.initialize();
  await sequelize.authenticate();
  const server = app.listen(config.port, () => {
    console.info(`InspectaApp API escuchando en el puerto ${config.port}.`);
  });

  const shutdown = (signal: string): void => {
    console.info(`Recibida señal ${signal}; cerrando servidor.`);
    server.close(() => {
      void sequelize.close().then(() => process.exit(0)).catch((error: unknown) => {
        console.error("Error al cerrar PostgreSQL.", error);
        process.exit(1);
      });
    });
  };
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

start().catch(async (error: unknown) => {
  console.error("No se pudo iniciar InspectaApp API.", {
    name: error instanceof Error ? error.name : "UnknownError",
  });
  await sequelize.close();
  process.exitCode = 1;
});
