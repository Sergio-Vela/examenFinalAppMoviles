import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  AlertController,
  IonButton,
  IonCard,
  IonCardContent,
  IonContent,
  IonLabel,
  IonSelect,
  IonSelectOption,
  IonSpinner,
} from '@ionic/angular';

import type { Inspection, InspectionStatus } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { apiErrorMessage } from '../../core/utils/api-error';

@Component({
  selector: 'app-history-page',
  standalone: true,
  templateUrl: './history.page.html',
  styleUrl: './history.page.scss',
  imports: [
    IonButton,
    IonCard,
    IonCardContent,
    IonContent,
    IonLabel,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    RouterLink,
  ],
})
export class HistoryPage {
  inspections: Inspection[] = [];
  filter: InspectionStatus | '' = '';
  loading = true;
  deletingId: number | null = null;
  errorMessage = '';

  private readonly api = inject(ApiService);
  private readonly alertController = inject(AlertController);
  private readonly feedback = inject(FeedbackService);

  ionViewWillEnter(): void {
    this.load();
  }

  filterChanged(value: InspectionStatus | ''): void {
    this.filter = value;
    this.load();
  }

  async confirmDelete(inspection: Inspection): Promise<void> {
    const alert = await this.alertController.create({
      header: 'Eliminar inspección',
      message: `¿Deseas eliminar "${inspection.nombre_sitio}" y sus fotografías? Esta acción no se puede deshacer.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => this.delete(inspection),
        },
      ],
    });
    await alert.present();
  }

  private load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.api.getInspections(this.filter).subscribe({
      next: (inspections) => {
        this.inspections = inspections;
        this.loading = false;
      },
      error: (error: unknown) => {
        this.errorMessage = apiErrorMessage(error, 'No se pudo cargar el historial.');
        this.loading = false;
      },
    });
  }

  private delete(inspection: Inspection): void {
    this.deletingId = inspection.id;
    this.api.deleteInspection(inspection.id).subscribe({
      next: (response) => {
        this.inspections = this.inspections.filter((item) => item.id !== inspection.id);
        this.deletingId = null;
        void this.feedback.show(response.mensaje);
      },
      error: (error: unknown) => {
        this.deletingId = null;
        void this.feedback.show(apiErrorMessage(error, 'No se pudo eliminar la inspección.'), 'danger');
      },
    });
  }
}
