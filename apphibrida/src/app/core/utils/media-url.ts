const PHOTO_IDENTIFIER = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function protectedMediaUrl(photoUrl: string, apiBaseUrl: string): string {
  const apiBase = apiBaseUrl.replace(/\/+$/, '');
  const apiOrigin = new URL(apiBase).origin;
  const returnedUrl = new URL(photoUrl, `${apiBase}/`);

  if (returnedUrl.origin !== apiOrigin) {
    throw new Error('La URL de fotografía no pertenece al servidor de la API.');
  }

  const identifier = returnedUrl.pathname.split('/').filter(Boolean).pop();
  if (!identifier || !PHOTO_IDENTIFIER.test(identifier)) {
    throw new Error('La URL de fotografía no contiene un identificador válido.');
  }

  return `${apiBase}/media/${identifier}`;
}
