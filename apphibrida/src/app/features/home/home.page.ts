import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonCard, IonCardContent, IonContent, IonIcon, IonSpinner } from '@ionic/angular';
import { forkJoin } from 'rxjs';

import type { Inspection, UserProfile } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';
import { apiErrorMessage } from '../../core/utils/api-error';

@Component({
  selector: 'app-home-page',
  standalone: true,
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
  imports: [IonButton, IonCard, IonCardContent, IonContent, IonIcon, IonSpinner, RouterLink],
})
export class HomePage {
  profile: UserProfile | null = null;
  inspections: Inspection[] = [];
  loading = signal(true);
  errorMessage = signal('');

  private readonly api = inject(ApiService);

  ionViewWillEnter(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    forkJoin({
      profile: this.api.getProfile(),
      inspections: this.api.getInspections(),
    }).subscribe({
      next: ({ profile, inspections }) => {
        this.profile = profile;
        this.inspections = inspections;
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(apiErrorMessage(error, 'No se pudo cargar el resumen.'));
        this.loading.set(false);
      },
    });
  }
}
