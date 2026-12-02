import { z } from "zod";

const nonEmpty = (max: number) => z.string().trim().min(1).max(max);

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
}).strict();

export const createUserSchema = z.object({
  nombre_completo: nonEmpty(150),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  telefono: nonEmpty(30),
  cargo: nonEmpty(100),
  zona_asignada: nonEmpty(120),
}).strict();

export const updateProfileSchema = z.object({
  nombre_completo: nonEmpty(150),
  telefono: nonEmpty(30),
  cargo: nonEmpty(100),
  zona_asignada: nonEmpty(120),
}).strict();

const nullableText = z.preprocess(
  (value) => value === undefined || value === "" ? null : value,
  z.string().nullable(),
);

export const createInspectionSchema = z.object({
  nombre_sitio: z.string().trim().min(1).max(60),
  tipo_inspeccion_id: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().safe().int().positive()),
  fecha_inspeccion: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  estado: z.enum(["Conforme", "No conforme"]),
  severidad: z.preprocess(
    (value) => value === undefined || value === "" ? null : value,
    z.enum(["Baja", "Media", "Alta", "Crítica"]).nullable(),
  ),
  observaciones: nullableText,
  requiere_seguimiento: z.enum(["true", "false"]).transform((value) => value === "true"),
  fecha_seguimiento: z.preprocess(
    (value) => value === undefined || value === "" ? null : value,
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  ),
}).strict();

export const listInspectionsQuerySchema = z.object({
  estado: z.enum(["Conforme", "No conforme"]).optional(),
}).strict();

export function parsePositiveId(value: string): number | null {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}
