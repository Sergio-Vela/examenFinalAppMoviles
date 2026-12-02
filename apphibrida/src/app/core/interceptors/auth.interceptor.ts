import type { HttpInterceptorFn } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';

import { environment } from '../../../environments/environment';
import { TokenStoreService } from '../services/token-store.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const tokens = inject(TokenStoreService);
  const router = inject(Router);
  const apiBase = environment.apiUrl.replace(/\/+$/, '');

  if (!request.url.startsWith(`${apiBase}/`)) return next(request);

  const isLoginRequest = request.url === `${apiBase}/auth/login`;
  if (isLoginRequest) return next(request);

  return from(tokens.read()).pipe(
    switchMap((token) => next(token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request)),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        void tokens.clear().catch((storageError: unknown) => {
          console.error('No se pudo limpiar el token de sesión.', storageError);
        });
        void router.navigateByUrl('/login', { replaceUrl: true });
      }
      return throwError(() => error);
    }),
  );
};
