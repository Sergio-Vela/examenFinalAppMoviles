import type { OnDestroy } from '@angular/core';
import { Component, inject, signal } from '@angular/core';
import type { AbstractControl, ValidationErrors } from '@angular/forms';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonInput,
  IonItem,
  IonLabel,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
} from '@ionic/angular';

import type { InspectionSeverity, InspectionStatus, InspectionType } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';
import { CameraService } from '../../core/services/camera.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { isCalendarDate, todayInGuatemala } from '../../core/utils/calendar-date';
import { trimmedTextLength } from '../../core/utils/trimmed-text-validators';

interface SelectedPhoto {
  file: File;
  previewUrl: string;
}

@Component({
  selector: 'app-inspection-form-page',
  standalone: true,
  templateUrl: './inspection-form.page.html',
  styleUrl: './inspection-form.page.scss',
  imports: [
    IonButton,
    IonContent,
    IonInput,
    IonItem,
    IonLabel,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTextarea,
    ReactiveFormsModule,
  ],
})
export class InspectionFormPage implements OnDestroy {
  readonly today = todayInGuatemala();
  readonly statuses: InspectionStatus[] = ['Conforme', 'No conforme'];
  readonly severities: InspectionSeverity[] = ['Baja', 'Media', 'Alta', 'Crítica'];
  readonly form = new FormGroup({
    nombre_sitio: new FormControl('', {
      nonNullable: true,
      validators: [trimmedTextLength(5, 60)],
    }),
    tipo_inspeccion_id: new FormControl<number | null>(null, Validators.required),
    fecha_inspeccion: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    estado: new FormControl<InspectionStatus>('Conforme', { nonNullable: true }),
    severidad: new FormControl<InspectionSeverity | null>(null),
    observaciones: new FormControl('', { nonNullable: true }),
    requiere_seguimiento: new FormControl(false, { nonNullable: true }),
    fecha_seguimiento: new FormControl('', { nonNullable: true }),
  });
  types: InspectionType[] = [];
  photos: SelectedPhoto[] = [];
  loadingTypes = signal(true);
  submitting = signal(false);
  pickingPhoto = signal(false);
  errorMessage = signal('');
  typeError = signal('');

  private readonly api = inject(ApiService);
  private readonly camera = inject(CameraService);
  private readonly feedback = inject(FeedbackService);
  private readonly router = inject(Router);

  constructor() {
    this.form.controls.fecha_inspeccion.addValidators((control) => this.validateInspectionDate(control));
    this.form.controls.estado.valueChanges.subscribe(() => this.updateConditionalValidators());
    this.form.controls.requiere_seguimiento.valueChanges.subscribe((required) => {
      if (!required) this.form.controls.fecha_seguimiento.setValue('', { emitEvent: false });
      this.updateConditionalValidators();
    });
    this.form.controls.fecha_inspeccion.valueChanges.subscribe(() =>
      this.form.controls.fecha_seguimiento.updateValueAndValidity({ emitEvent: false }),
    );
    this.updateConditionalValidators();
  }

  ionViewWillEnter(): void {
    this.loadingTypes.set(true);
    this.typeError.set('');
    this.api.getInspectionTypes().subscribe({
      next: (types) => {
        this.types = types;
        this.loadingTypes.set(false);
      },
      error: (error: unknown) => {
        this.typeError.set(apiErrorMessage(error, 'No se pudo cargar el catálogo de inspecciones.'));
        this.loadingTypes.set(false);
      },
    });
  }

  ngOnDestroy(): void {
    this.clearPhotoPreviews();
  }

  ionViewWillLeave(): void {
    this.clearPhotoPreviews();
  }

  private clearPhotoPreviews(): void {
    this.photos.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl));
    this.photos = [];
  }

  async chooseFromGallery(): Promise<void> {
    const remaining = 3 - this.photos.length;
    if (remaining <= 0) {
      this.errorMessage.set('Puedes adjuntar un máximo de tres fotografías.');
      return;
    }

    this.pickingPhoto.set(true);
    this.errorMessage.set('');
    try {
      const files = await this.camera.pickFromGallery(remaining);
      this.addPhotos(files);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'No se pudo abrir la galería.');
    } finally {
      this.pickingPhoto.set(false);
    }
  }

  async takePhoto(): Promise<void> {
    if (this.photos.length >= 3) {
      this.errorMessage.set('Puedes adjuntar un máximo de tres fotografías.');
      return;
    }

    this.pickingPhoto.set(true);
    this.errorMessage.set('');
    try {
      this.addPhotos([await this.camera.takePhoto()]);
    } catch (error) {
      this.errorMessage.set(error instanceof Error ? error.message : 'No se pudo abrir la cámara.');
    } finally {
      this.pickingPhoto.set(false);
    }
  }

  removePhoto(index: number): void {
    const [removed] = this.photos.splice(index, 1);
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    this.photos = [...this.photos];
  }

  submit(): void {
    this.errorMessage.set('');
    this.form.markAllAsTouched();

    if (this.form.invalid) return;
    if (this.photos.length < 1 || this.photos.length > 3) {
      this.errorMessage.set('Adjunta entre una y tres fotografías.');
      return;
    }
    if (this.form.controls.severidad.value === 'Crítica' && this.photos.length < 2) {
      this.errorMessage.set('Para severidad crítica debes adjuntar al menos dos fotografías.');
      return;
    }
    if (this.loadingTypes() || this.typeError()) {
      this.errorMessage.set(this.typeError() || 'Espera a que cargue el catálogo de inspecciones.');
      return;
    }

    const values = this.form.getRawValue();
    const formData = new FormData();
    formData.append('nombre_sitio', values.nombre_sitio.trim());
    formData.append('tipo_inspeccion_id', String(values.tipo_inspeccion_id));
    formData.append('fecha_inspeccion', values.fecha_inspeccion);
    formData.append('estado', values.estado);
    formData.append('requiere_seguimiento', String(values.requiere_seguimiento));
    if (values.estado === 'No conforme') {
      if (values.severidad) formData.append('severidad', values.severidad);
      formData.append('observaciones', values.observaciones.trim());
    }
    if (values.requiere_seguimiento) {
      formData.append('fecha_seguimiento', values.fecha_seguimiento);
    }
    this.photos.forEach(({ file }) => formData.append('fotografias', file, file.name));

    this.submitting.set(true);
    this.api.createInspection(formData).subscribe({
      next: (inspection) => {
        this.submitting.set(false);
        this.clearPhotoPreviews();
        this.form.reset({
          nombre_sitio: '',
          tipo_inspeccion_id: null,
          fecha_inspeccion: '',
          estado: 'Conforme',
          severidad: null,
          observaciones: '',
          requiere_seguimiento: false,
          fecha_seguimiento: '',
        });
        void this.feedback.show(`Inspección ${inspection.codigo} creada correctamente.`);
        void this.router.navigate(['/app/inspections', inspection.id]);
      },
      error: (error: unknown) => {
        this.errorMessage.set(apiErrorMessage(error, 'No se pudo guardar la inspección.'));
        this.submitting.set(false);
      },
    });
  }

  private addPhotos(files: File[]): void {
    const accepted = new Set(['image/jpeg', 'image/png', 'image/webp']);
    for (const file of files) {
      if (!accepted.has(file.type.toLowerCase())) {
        this.errorMessage.set('Solo se aceptan fotografías JPEG, PNG o WebP.');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        this.errorMessage.set('Cada fotografía debe pesar como máximo 5 MiB.');
        continue;
      }
      if (this.photos.length >= 3) {
        this.errorMessage.set('Puedes adjuntar un máximo de tres fotografías.');
        break;
      }
      this.photos.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    this.photos = [...this.photos];
  }

  private updateConditionalValidators(): void {
    const nonCompliant = this.form.controls.estado.value === 'No conforme';
    const severity = this.form.controls.severidad;
    const observations = this.form.controls.observaciones;
    const followUpDate = this.form.controls.fecha_seguimiento;

    severity.setValidators(nonCompliant ? [Validators.required] : []);
    observations.setValidators(nonCompliant ? [trimmedTextLength(20)] : []);
    followUpDate.setValidators([
      ...(this.form.controls.requiere_seguimiento.value ? [Validators.required] : []),
      (control) => this.validateFollowUpDate(control),
    ]);
    severity.updateValueAndValidity({ emitEvent: false });
    observations.updateValueAndValidity({ emitEvent: false });
    followUpDate.updateValueAndValidity({ emitEvent: false });
  }

  private validateInspectionDate(control: AbstractControl): ValidationErrors | null {
    const value = String(control.value ?? '');
    if (!value) return null;
    if (!isCalendarDate(value)) return { invalidCalendarDate: true };
    return value > this.today ? { futureDate: true } : null;
  }

  private validateFollowUpDate(control: AbstractControl): ValidationErrors | null {
    const value = String(control.value ?? '');
    if (!value) return null;
    if (!isCalendarDate(value)) return { invalidCalendarDate: true };
    const inspectionDate = this.form.controls.fecha_inspeccion.value;
    return inspectionDate && value <= inspectionDate ? { dateNotAfterInspection: true } : null;
  }
}
