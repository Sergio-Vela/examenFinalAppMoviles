import { Injectable } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

@Injectable({ providedIn: 'root' })
export class CameraService {
  async pickFromGallery(limit: number): Promise<File[]> {
    const result = await Camera.pickImages({ quality: 85, limit });
    return Promise.all(result.photos.map((photo) => this.toFile(photo.webPath, photo.format)));
  }

  async takePhoto(): Promise<File> {
    const photo = await Camera.getPhoto({
      quality: 85,
      allowEditing: false,
      resultType: CameraResultType.Uri,
      source: CameraSource.Camera,
    });
    return this.toFile(photo.webPath, photo.format);
  }

  private async toFile(webPath: string | undefined, format: string): Promise<File> {
    if (!webPath) throw new Error('El dispositivo no devolvió una ruta de fotografía.');

    const response = await fetch(webPath);
    if (!response.ok) throw new Error('No se pudo leer la fotografía seleccionada.');
    const blob = await response.blob();
    const mimeType = blob.type.toLowerCase() || this.mimeFromFormat(format);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
      throw new Error('Selecciona una fotografía JPEG, PNG o WebP.');
    }

    const extension = mimeType === 'image/jpeg' ? 'jpg' : mimeType.slice('image/'.length);
    return new File([blob], `inspecta-${Date.now()}.${extension}`, {
      type: mimeType,
      lastModified: Date.now(),
    });
  }

  private mimeFromFormat(format: string): string {
    if (format === 'jpeg') return 'image/jpeg';
    if (format === 'png') return 'image/png';
    if (format === 'webp') return 'image/webp';
    return 'application/octet-stream';
  }
}
