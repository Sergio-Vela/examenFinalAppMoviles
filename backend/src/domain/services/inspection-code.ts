import { AppError } from "../errors/app-error";

export function formatInspectionCode(prefix: string, sequenceValue: number): string {
  if (!/^\d{4}$/.test(prefix) || prefix !== "3330") {
    throw new AppError(500, "INVALID_INSPECTION_PREFIX", "La configuración del prefijo de inspección no es válida.");
  }
  if (!Number.isInteger(sequenceValue) || sequenceValue < 1 || sequenceValue > 999) {
    throw new AppError(422, "INSPECTION_CODE_EXHAUSTED", "Se agotó el rango de códigos de inspección disponible.");
  }
  return `INS-${prefix}-${String(sequenceValue).padStart(3, "0")}`;
}
