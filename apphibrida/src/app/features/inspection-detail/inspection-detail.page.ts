import { Component, inject, signal, ViewChild } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AlertController, IonButton, IonContent, IonSpinner } from '@ionic/angular';

import type { Inspection } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { PhotoGalleryComponent } from '../../shared/photo-gallery/photo-gallery.component';

@Component({
  selector: 'app-inspection-detail-page',
  standalone: true,
  templateUrl: './inspection-detail.page.html',
  styleUrl: './inspection-detail.page.scss',
  imports: [IonButton, IonContent, IonSpinner, PhotoGalleryComponent, RouterLink],
})
export class InspectionDetailPage {
  @ViewChild(PhotoGalleryComponent) private photoGallery?: PhotoGalleryComponent;

  inspection: Inspection | null = null;
  loading = signal(true);
  deleting = signal(false);
  errorMessage = signal('');

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly alertController = inject(AlertController);
  private readonly feedback = inject(FeedbackService);

  ionViewWillEnter(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    this.inspection = null;
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
      this.errorMessage.set('El identificador de la inspección no es válido.');
      this.loading.set(false);
      return;
    }

    this.api.getInspection(id).subscribe({
      next: (inspection) => {
        this.inspection = inspection;
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.errorMessage.set(apiErrorMessage(error, 'No se pudo cargar el detalle.'));
        this.loading.set(false);
      },
    });
  }

  ionViewWillLeave(): void {
    this.photoGallery?.release();
  }

  async confirmDelete(): Promise<void> {
    if (!this.inspection) return;
    const alert = await this.alertController.create({
      header: 'Eliminar inspección',
      message: `¿Deseas eliminar "${this.inspection.nombre_sitio}" y sus fotografías? Esta acción no se puede deshacer.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar', role: 'destructive', handler: () => this.delete() },
      ],
    });
    await alert.present();
  }

  private delete(): void {
    if (!this.inspection) return;
    this.deleting.set(true);
    this.api.deleteInspection(this.inspection.id).subscribe({
      next: (response) => {
        this.deleting.set(false);
        void this.feedback.show(response.mensaje);
        void this.router.navigateByUrl('/app/inspections');
      },
      error: (error: unknown) => {
        this.deleting.set(false);
        void this.feedback.show(apiErrorMessage(error, 'No se pudo eliminar la inspección.'), 'danger');
      },
    });
  }
}
