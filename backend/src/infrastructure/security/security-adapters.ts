import bcrypt from "bcrypt";
import jwt, { JwtPayload } from "jsonwebtoken";
import { PasswordHasher, TokenService } from "../../domain/interfaces/repositories";
import { AppError } from "../../domain/errors/app-error";
import { config } from "../../config/env";

export class BcryptPasswordHasher implements PasswordHasher {
  async hash(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  async compare(password: string, passwordHash: string): Promise<boolean> {
    return bcrypt.compare(password, passwordHash);
  }
}

function expirationSeconds(value: string): number {
  if (/^\d+$/.test(value)) return Number(value);
  const match = /^(\d+)(s|m|h|d|w)$/i.exec(value);
  if (!match) throw new Error("JWT_EXPIRES_IN no tiene un formato soportado.");
  const amount = Number(match[1]);
  const factors: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400, w: 604800 };
  return amount * factors[match[2].toLowerCase()];
}

export class JsonWebTokenService implements TokenService {
  private readonly ttlSeconds = expirationSeconds(config.jwtExpiresIn);

  sign(userId: number): string {
    return jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: this.ttlSeconds });
  }

  verify(token: string): number {
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      if (typeof payload === "string") throw new Error("Invalid JWT payload");
      const subject = (payload as JwtPayload).sub;
      const userId = Number(subject);
      if (!Number.isSafeInteger(userId) || userId < 1) throw new Error("Invalid JWT subject");
      return userId;
    } catch {
      throw new AppError(401, "UNAUTHORIZED", "Autenticación ausente o inválida.");
    }
  }

  getExpirationSeconds(): number {
    return this.ttlSeconds;
  }
}

export function matchesAdminKey(candidate: string | undefined): boolean {
  if (!candidate) return false;
  const expected = Buffer.from(config.userCreationKey, "utf8");
  const actual = Buffer.from(candidate, "utf8");
  return expected.length === actual.length && require("node:crypto").timingSafeEqual(expected, actual);
}
