import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { IonButton, IonContent, IonInput, IonItem, IonLabel, IonNote, IonSpinner } from '@ionic/angular';

import type { UserProfile } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { trimmedTextLength } from '../../core/utils/trimmed-text-validators';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  templateUrl: './profile.page.html',
  styleUrl: './profile.page.scss',
  imports: [IonButton, IonContent, IonInput, IonItem, IonLabel, IonNote, IonSpinner, ReactiveFormsModule],
})
export class ProfilePage {
  readonly form = new FormGroup({
    nombre_completo: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextLength(1, 150)],
    }),
    telefono: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextLength(1, 30)],
    }),
    cargo: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextLength(1, 100)],
    }),
    zona_asignada: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextLength(1, 120)],
    }),
  });
  profile: UserProfile | null = null;
  loading = true;
  saving = false;
  errorMessage = '';

  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);

  ionViewWillEnter(): void {
    this.loading = true;
    this.errorMessage = '';
    this.api.getProfile().subscribe({
      next: (profile) => {
        this.profile = profile;
        this.form.patchValue({
          nombre_completo: profile.nombre_completo,
          telefono: profile.telefono,
          cargo: profile.cargo,
          zona_asignada: profile.zona_asignada,
        });
        this.loading = false;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo cargar tu perfil.');
        this.loading = false;
      },
    });
  }

  save(): void {
    this.errorMessage = '';
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.api.updateProfile(this.form.getRawValue()).subscribe({
      next: (profile) => {
        this.profile = profile;
        this.saving = false;
        void this.feedback.show('Tu perfil se actualizó correctamente.');
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo actualizar tu perfil.');
        this.saving = false;
      },
    });
  }
}
