import { Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

const TOKEN_KEY = 'inspecta_access_token';

@Injectable({ providedIn: 'root' })
export class TokenStoreService {
  private readonly currentToken = signal<string | null>(null);
  private readonly ready = Preferences.get({ key: TOKEN_KEY }).then(({ value }) => {
    this.currentToken.set(value);
  });

  async read(): Promise<string | null> {
    await this.ready;
    return this.currentToken();
  }

  async save(token: string): Promise<void> {
    await Preferences.set({ key: TOKEN_KEY, value: token });
    this.currentToken.set(token);
  }

  async clear(): Promise<void> {
    await Preferences.remove({ key: TOKEN_KEY });
    this.currentToken.set(null);
  }
}
