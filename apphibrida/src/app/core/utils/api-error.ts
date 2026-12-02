import { HttpErrorResponse } from '@angular/common/http';

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) return fallback;
  if (error.status === 0) return 'No se pudo conectar con el servidor. Revisa tu conexión a Internet.';

  const response = error.error as { error?: { mensaje?: string }; message?: string } | null | undefined;
  return response?.error?.mensaje ?? response?.message ?? fallback;
}
