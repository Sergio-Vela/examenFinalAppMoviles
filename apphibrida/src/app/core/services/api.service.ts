import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type {
  DeleteInspectionResponse,
  Inspection,
  InspectionStatus,
  InspectionType,
  LoginResponse,
  UserProfile,
} from '../models/api.models';
import { protectedMediaUrl } from '../utils/media-url';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface ProfileUpdate {
  nombre_completo: string;
  telefono: string;
  cargo: string;
  zona_asignada: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl.replace(/\/+$/, '');

  login(credentials: LoginCredentials): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(this.url('auth/login'), credentials);
  }

  getProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(this.url('perfil'));
  }

  updateProfile(profile: ProfileUpdate): Observable<UserProfile> {
    return this.http.put<UserProfile>(this.url('perfil'), profile);
  }

  getInspectionTypes(): Observable<InspectionType[]> {
    return this.http.get<InspectionType[]>(this.url('tipos-inspeccion'));
  }

  createInspection(form: FormData): Observable<Inspection> {
    return this.http.post<Inspection>(this.url('inspecciones'), form);
  }

  getInspections(status?: InspectionStatus | ''): Observable<Inspection[]> {
    let params = new HttpParams();
    if (status) params = params.set('estado', status);
    return this.http.get<Inspection[]>(this.url('inspecciones'), { params });
  }

  getInspection(id: number): Observable<Inspection> {
    return this.http.get<Inspection>(this.url(`inspecciones/${id}`));
  }

  deleteInspection(id: number): Observable<DeleteInspectionResponse> {
    return this.http.delete<DeleteInspectionResponse>(this.url(`inspecciones/${id}`));
  }

  downloadPhoto(url: string): Observable<Blob> {
    return this.http.get(protectedMediaUrl(url, this.baseUrl), { responseType: 'blob' });
  }

  private url(path: string): string {
    return `${this.baseUrl}/${path.replace(/^\/+/, '')}`;
  }
}
