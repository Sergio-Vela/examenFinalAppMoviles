import type { OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { Component, Input, inject, signal } from '@angular/core';
import { IonButton, IonContent, IonIcon, IonModal, IonSpinner } from '@ionic/angular';
import { Subscription } from 'rxjs';

import type { InspectionPhoto } from '../../core/models/api.models';
import { ApiService } from '../../core/services/api.service';

interface GalleryImage {
  photo: InspectionPhoto;
  objectUrl: string | null;
  failed: boolean;
}

@Component({
  selector: 'app-photo-gallery',
  standalone: true,
  templateUrl: './photo-gallery.component.html',
  styleUrl: './photo-gallery.component.scss',
  imports: [IonButton, IonContent, IonIcon, IonModal, IonSpinner],
})
export class PhotoGalleryComponent implements OnChanges, OnDestroy {
  @Input() photos: InspectionPhoto[] = [];

  images = signal<GalleryImage[]>([]);
  selectedUrl = signal<string | null>(null);

  private readonly api = inject(ApiService);
  private requests = new Subscription();
  private readonly objectUrls = new Set<string>();

  ngOnChanges(_changes: SimpleChanges): void {
    this.requests.unsubscribe();
    this.requests = new Subscription();
    this.revokeObjectUrls();
    this.selectedUrl.set(null);
    this.images.set(this.photos.map((photo) => ({ photo, objectUrl: null, failed: false })));

    this.images().forEach((image, index) => {
      this.requests.add(
        this.api.downloadPhoto(image.photo.url).subscribe({
          next: (blob) => {
            const objectUrl = URL.createObjectURL(blob);
            this.objectUrls.add(objectUrl);
            this.images.update((images) =>
              images.map((current, currentIndex) =>
                currentIndex === index ? { ...image, objectUrl, failed: false } : current,
              ),
            );
          },
          error: () => {
            this.images.update((images) =>
              images.map((current, currentIndex) => (currentIndex === index ? { ...image, failed: true } : current)),
            );
          },
        }),
      );
    });
  }

  ngOnDestroy(): void {
    this.release();
  }

  release(): void {
    this.requests.unsubscribe();
    this.requests = new Subscription();
    this.images.set([]);
    this.selectedUrl.set(null);
    this.revokeObjectUrls();
  }

  open(objectUrl: string): void {
    this.selectedUrl.set(objectUrl);
  }

  close(): void {
    this.selectedUrl.set(null);
  }

  private revokeObjectUrls(): void {
    this.objectUrls.forEach((url) => URL.revokeObjectURL(url));
    this.objectUrls.clear();
  }
}
