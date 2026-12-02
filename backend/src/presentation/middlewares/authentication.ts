import { NextFunction, Request, Response } from "express";
import { AppError } from "../../domain/errors/app-error";
import { UserRepository, TokenService } from "../../domain/interfaces/repositories";
import { matchesAdminKey } from "../../infrastructure/security/security-adapters";

declare global {
  namespace Express {
    interface Request {
      authenticatedUserId?: number;
    }
  }
}

export function requireJwt(tokens: TokenService, users: UserRepository) {
  return async (request: Request, _response: Response, next: NextFunction): Promise<void> => {
    try {
      const authorization = request.header("Authorization");
      const match = /^Bearer\s+(.+)$/i.exec(authorization ?? "");
      if (!match) throw new AppError(401, "UNAUTHORIZED", "Autenticación ausente o inválida.");
      const userId = tokens.verify(match[1]);
      const user = await users.findById(userId);
      if (!user || !user.active) throw new AppError(401, "UNAUTHORIZED", "Autenticación ausente o inválida.");
      request.authenticatedUserId = userId;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireAdminKey(request: Request, _response: Response, next: NextFunction): void {
  if (!matchesAdminKey(request.header("X-ADMIN-KEY"))) {
    next(new AppError(403, "FORBIDDEN", "La clave administrativa es inválida o no fue proporcionada."));
    return;
  }
  next();
}
