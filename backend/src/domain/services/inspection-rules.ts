import { AppError } from "../errors/app-error";
import { NewInspection, InspectionPhoto } from "../entities/inspection";

export function validateInspectionRules(input: NewInspection, photos: InspectionPhoto[] | Array<unknown>): void {
  if (input.siteName.trim().length < 5 || input.siteName.trim().length > 60) {
    throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
      nombre_sitio: "Debe contener entre 5 y 60 caracteres.",
    });
  }
  if (input.status === "No conforme") {
    if (!input.severity) {
      throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
        severidad: "Es obligatoria para inspecciones No conforme.",
      });
    }
    if (!input.observations || input.observations.trim().length < 20) {
      throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
        observaciones: "Debe contener al menos 20 caracteres para inspecciones No conforme.",
      });
    }
  }
  if (input.status === "Conforme" && input.severity !== null) {
    throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
      severidad: "Debe omitirse o ser null para inspecciones Conforme.",
    });
  }
  if (input.requiresFollowUp) {
    if (!input.followUpDate || input.followUpDate <= input.inspectionDate) {
      throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
        fecha_seguimiento: "Debe ser posterior a la fecha de inspección.",
      });
    }
  } else if (input.followUpDate !== null) {
    throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
      fecha_seguimiento: "Debe omitirse o ser null cuando no requiere seguimiento.",
    });
  }
  const minimumPhotos = input.severity === "Crítica" ? 2 : 1;
  if (photos.length < minimumPhotos || photos.length > 3) {
    throw new AppError(422, "VALIDATION_ERROR", "La solicitud contiene datos inválidos.", {
      fotografias: input.severity === "Crítica"
        ? "Se requieren entre 2 y 3 fotografías para severidad Crítica."
        : "Se requieren entre 1 y 3 fotografías.",
    });
  }
}
