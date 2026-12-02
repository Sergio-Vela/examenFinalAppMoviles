import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { TokenStoreService } from '../services/token-store.service';

export const guestGuard: CanActivateFn = async () => {
  const token = await inject(TokenStoreService).read();
  return token ? inject(Router).createUrlTree(['/app/home']) : true;
};
