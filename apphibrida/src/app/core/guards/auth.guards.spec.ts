import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, CanActivateFn, RouterStateSnapshot } from '@angular/router';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { TokenStoreService } from '../services/token-store.service';

import { authGuard } from './auth.guard';
import { guestGuard } from './guest.guard';

function configureToken(token: string | null): void {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: TokenStoreService, useValue: { read: () => Promise.resolve(token) } }],
  });
}

function runGuard(guard: CanActivateFn) {
  return TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot));
}

describe('route guards', () => {
  it('redirects authenticated users away from login', async () => {
    configureToken('valid-token');

    const result = await runGuard(guestGuard);

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/app/home');
  });

  it('allows guests to reach login', async () => {
    configureToken(null);

    expect(await runGuard(guestGuard)).toBe(true);
  });

  it('redirects unauthenticated users to login', async () => {
    configureToken(null);

    const result = await runGuard(authGuard);

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/login');
  });

  it('allows authenticated users into protected routes', async () => {
    configureToken('valid-token');

    expect(await runGuard(authGuard)).toBe(true);
  });
});
