import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { TokenStoreService } from '../services/token-store.service';

export const authGuard: CanActivateFn = async () => {
  const token = await inject(TokenStoreService).read();
  return token ? true : inject(Router).createUrlTree(['/login']);
};
