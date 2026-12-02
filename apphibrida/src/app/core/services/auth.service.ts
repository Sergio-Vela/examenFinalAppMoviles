import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import { switchMap, from, map } from 'rxjs';

import type { LoginResponse } from '../models/api.models';

import type { LoginCredentials } from './api.service';
import { ApiService } from './api.service';
import { TokenStoreService } from './token-store.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly tokens = inject(TokenStoreService);

  login(credentials: LoginCredentials): Observable<LoginResponse> {
    return this.api
      .login(credentials)
      .pipe(switchMap((response) => from(this.tokens.save(response.access_token)).pipe(map(() => response))));
  }

  async logout(): Promise<void> {
    await this.tokens.clear();
  }
}
