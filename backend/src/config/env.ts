import "dotenv/config";
import path from "node:path";
import { z } from "zod";

const optionalValue = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  BASE_URL: z.string().url(),
  CORS_ORIGIN: z.string().default(""),
  DATABASE_URL: optionalValue,
  DB_HOST: optionalValue,
  DB_PORT: z.preprocess((value) => value === "" ? undefined : value, z.coerce.number().int().min(1).max(65535).default(5432)),
  DB_NAME: optionalValue,
  DB_USER: optionalValue,
  DB_PASSWORD: optionalValue,
  JWT_SECRET: z.string().min(32, "JWT_SECRET debe contener al menos 32 caracteres."),
  JWT_EXPIRES_IN: z.string().default("1h"),
  USER_CREATION_KEY: z.string().min(1),
  INSPECTION_CODE_PREFIX: z.string().regex(/^\d{4}$/, "INSPECTION_CODE_PREFIX debe contener exactamente cuatro dígitos."),
  UPLOAD_DIR: z.string().min(1),
  MAX_FILE_SIZE: z.coerce.number().int().positive().max(25 * 1024 * 1024).default(5 * 1024 * 1024),
});

const result = envSchema.safeParse(process.env);
if (!result.success) {
  const problems = result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
  throw new Error(`Configuración de entorno inválida:\n- ${problems.join("\n- ")}`);
}

const values = result.data;
const baseUrl = new URL(values.BASE_URL);
if (baseUrl.pathname !== "/" || baseUrl.search || baseUrl.hash || baseUrl.username || baseUrl.password) {
  throw new Error("BASE_URL debe ser el origen público de la API, sin ruta, credenciales, consulta ni fragmento.");
}
if (!values.DATABASE_URL && !(values.DB_HOST && values.DB_NAME && values.DB_USER && values.DB_PASSWORD)) {
  throw new Error("Configure DATABASE_URL o todos los valores DB_HOST, DB_NAME, DB_USER y DB_PASSWORD.");
}
if (values.INSPECTION_CODE_PREFIX !== "3330") {
  throw new Error("INSPECTION_CODE_PREFIX está fijado en 3330 para este proyecto.");
}
if (values.NODE_ENV === "production" && !path.isAbsolute(values.UPLOAD_DIR)) {
  throw new Error("En producción, UPLOAD_DIR debe ser una ruta absoluta externa al repositorio.");
}
if (!/^(?:\d+|(?:\d+)?(?:s|m|h|d|w))$/i.test(values.JWT_EXPIRES_IN)) {
  throw new Error("JWT_EXPIRES_IN debe ser segundos o una duración como 15m, 1h o 7d.");
}

export const config = {
  nodeEnv: values.NODE_ENV,
  port: values.PORT,
  baseUrl: values.BASE_URL.replace(/\/+$/, ""),
  corsOrigins: values.CORS_ORIGIN.split(",").map((origin) => origin.trim()).filter(Boolean),
  databaseUrl: values.DATABASE_URL,
  database: {
    host: values.DB_HOST,
    port: values.DB_PORT,
    name: values.DB_NAME,
    user: values.DB_USER,
    password: values.DB_PASSWORD,
  },
  jwtSecret: values.JWT_SECRET,
  jwtExpiresIn: values.JWT_EXPIRES_IN,
  userCreationKey: values.USER_CREATION_KEY,
  inspectionCodePrefix: values.INSPECTION_CODE_PREFIX,
  uploadDir: path.resolve(process.cwd(), values.UPLOAD_DIR),
  maxFileSize: values.MAX_FILE_SIZE,
} as const;
