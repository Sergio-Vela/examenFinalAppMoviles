import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { TokenStoreService } from '../services/token-store.service';

export const guestGuard: CanActivateFn = async () => {
  const tokens = inject(TokenStoreService);
  const router = inject(Router);
  const token = await tokens.read();
  return token ? router.createUrlTree(['/app/home']) : true;
};
