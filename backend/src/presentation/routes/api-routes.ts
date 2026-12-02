import { Router } from "express";
import multer from "multer";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { config } from "../../config/env";
import { TokenService, UserRepository } from "../../domain/interfaces/repositories";
import { AppError } from "../../domain/errors/app-error";
import { LocalPhotoStorage } from "../../infrastructure/storage/local-photo-storage";
import { ApiController } from "../controllers/api-controller";
import { asyncHandler } from "../middlewares/async-handler";
import { requireAdminKey, requireJwt } from "../middlewares/authentication";

const acceptedMimeByExtension: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

export function createApiRouter(
  controller: ApiController,
  tokens: TokenService,
  users: UserRepository,
  storage: LocalPhotoStorage,
): Router {
  const router = Router();
  const authenticate = requireJwt(tokens, users);
  const upload = multer({
    storage: multer.diskStorage({
      destination: storage.getTemporaryDirectory(),
      filename: (_request, _file, callback) => callback(null, `${randomUUID()}.upload`),
    }),
    limits: { fileSize: config.maxFileSize, files: 3, fields: 10, parts: 13 },
    fileFilter: (_request, file, callback) => {
      const extension = path.extname(file.originalname).toLowerCase();
      if (acceptedMimeByExtension[extension] !== file.mimetype.toLowerCase()) {
        callback(new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
          fotografias: "Solo se aceptan archivos JPEG, PNG y WebP con MIME correspondiente.",
        }));
        return;
      }
      callback(null, true);
    },
  });

  router.post("/auth/login", asyncHandler(controller.login));
  router.post("/usuarios", requireAdminKey, asyncHandler(controller.createUser));
  router.get("/perfil", authenticate, asyncHandler(controller.getProfile));
  router.put("/perfil", authenticate, asyncHandler(controller.updateProfile));
  router.get("/tipos-inspeccion", authenticate, asyncHandler(controller.getTypes));
  router.post("/inspecciones", authenticate, upload.array("fotografias", 3), asyncHandler(controller.createInspection));
  router.get("/inspecciones", authenticate, asyncHandler(controller.listInspections));
  router.get("/inspecciones/:id", authenticate, asyncHandler(controller.getInspection));
  router.delete("/inspecciones/:id", authenticate, asyncHandler(controller.deleteInspection));
  router.get("/media/:identificador", authenticate, asyncHandler(controller.getMedia));
  return router;
}
