import cors from "cors";
import express from "express";
import helmet from "helmet";
import { config } from "./config/env";
import { SequelizeInspectionRepository, SequelizeInspectionTypeRepository, SequelizeUserRepository } from "./infrastructure/repositories/sequelize-repositories";
import { BcryptPasswordHasher, JsonWebTokenService } from "./infrastructure/security/security-adapters";
import { LocalPhotoStorage } from "./infrastructure/storage/local-photo-storage";
import { AuthUseCases, InspectionUseCases, UserUseCases } from "./application/use-cases/use-cases";
import { ApiController } from "./presentation/controllers/api-controller";
import { createApiRouter } from "./presentation/routes/api-routes";
import { errorHandler } from "./presentation/middlewares/error-handler";
import { AppError } from "./domain/errors/app-error";

export const userRepository = new SequelizeUserRepository();
export const inspectionTypeRepository = new SequelizeInspectionTypeRepository();
export const inspectionRepository = new SequelizeInspectionRepository();
export const passwordHasher = new BcryptPasswordHasher();
export const tokenService = new JsonWebTokenService();
export const photoStorage = new LocalPhotoStorage();

const authUseCases = new AuthUseCases(userRepository, passwordHasher, tokenService);
const userUseCases = new UserUseCases(userRepository, passwordHasher);
const inspectionUseCases = new InspectionUseCases(inspectionRepository, inspectionTypeRepository, photoStorage);
const apiController = new ApiController(authUseCases, userUseCases, inspectionUseCases, photoStorage);

export const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || config.corsOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new AppError(403, "FORBIDDEN", "El origen no está autorizado por CORS."));
  },
  credentials: false,
}));
app.use(express.json({ limit: "64kb" }));
app.use(createApiRouter(apiController, tokenService, userRepository, photoStorage));
app.use((_request, response) => {
  response.status(404).json({ error: { codigo: "NOT_FOUND", mensaje: "El recurso no existe." } });
});
app.use(errorHandler);
