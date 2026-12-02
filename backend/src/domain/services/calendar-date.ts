import { AppError } from "../errors/app-error";

const BUSINESS_TIME_ZONE = "America/Guatemala";

export function isValidCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function businessDateNow(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: BUSINESS_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function assertInspectionDate(value: string, now = new Date()): void {
  if (!isValidCalendarDate(value)) {
    throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
      fecha_inspeccion: "Debe ser una fecha válida con formato YYYY-MM-DD.",
    });
  }
  if (value > businessDateNow(now)) {
    throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
      fecha_inspeccion: "No puede ser futura según el calendario de America/Guatemala.",
    });
  }
}
