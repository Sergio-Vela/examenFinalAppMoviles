export interface LoginResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  usuario: UserProfile;
}

export interface UserProfile {
  id: number;
  nombre_completo: string;
  email: string;
  telefono: string;
  cargo: string;
  zona_asignada: string;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface InspectionType {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

export type InspectionStatus = 'Conforme' | 'No conforme';
export type InspectionSeverity = 'Baja' | 'Media' | 'Alta' | 'Crítica';

export interface InspectionPhoto {
  id: number;
  url: string;
  nombre_archivo?: string;
  fecha_creacion?: string;
}

export interface Inspection {
  id: number;
  codigo: string;
  usuario_id?: number;
  tipo_inspeccion?: {
    id: number;
    nombre: string;
  };
  nombre_sitio: string;
  fecha_inspeccion: string;
  estado: InspectionStatus;
  severidad: InspectionSeverity | null;
  observaciones?: string | null;
  requiere_seguimiento?: boolean;
  fecha_seguimiento?: string | null;
  fotografias: InspectionPhoto[];
  created_at?: string;
  updated_at?: string;
}

export interface DeleteInspectionResponse {
  mensaje: string;
}
