import { Component, inject, signal } from '@angular/core';
import { IonCard, IonCardContent, IonContent, IonSpinner } from '@ionic/angular';

import type { InspectionType } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';
import { apiErrorMessage } from '../../core/utils/api-error';

@Component({
  selector: 'app-types-page',
  standalone: true,
  templateUrl: './types.page.html',
  styleUrl: './types.page.scss',
  imports: [IonCard, IonCardContent, IonContent, IonSpinner],
})
export class TypesPage {
  types: InspectionType[] = [];
  loading = signal(true);
  errorMessage = signal('');

  private readonly api = inject(ApiService);

  ionViewWillEnter(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.api.getInspectionTypes().subscribe({
      next: (types) => {
        this.types = types;
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(apiErrorMessage(error, 'No se pudo cargar el catálogo.'));
        this.loading.set(false);
      },
    });
  }
}
