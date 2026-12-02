export type InspectionStatus = "Conforme" | "No conforme";
export type Severity = "Baja" | "Media" | "Alta" | "Crítica";

export interface InspectionPhoto {
  id: number;
  inspectionId: number;
  url: string;
  filename: string;
  createdAt: Date;
}

export interface InspectionType {
  id: number;
  name: string;
  description: string | null;
  active: boolean;
}

export interface Inspection {
  id: number;
  userId: number;
  inspectionTypeId: number;
  code: string;
  siteName: string;
  inspectionDate: string;
  status: InspectionStatus;
  severity: Severity | null;
  observations: string | null;
  requiresFollowUp: boolean;
  followUpDate: string | null;
  createdAt: Date;
  updatedAt: Date;
  inspectionType?: InspectionType;
  photos: InspectionPhoto[];
}

export interface NewInspection {
  inspectionTypeId: number;
  siteName: string;
  inspectionDate: string;
  status: InspectionStatus;
  severity: Severity | null;
  observations: string | null;
  requiresFollowUp: boolean;
  followUpDate: string | null;
}
