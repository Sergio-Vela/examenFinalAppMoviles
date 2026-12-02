import { InspectionTypeModel } from "../../models";

const initialTypes = [
  { nombre: "Seguridad", descripcion: "Condiciones de seguridad del sitio." },
  { nombre: "Higiene", descripcion: "Condiciones de higiene y saneamiento." },
  { nombre: "Infraestructura", descripcion: "Estado de instalaciones e infraestructura." },
  { nombre: "Ambiental", descripcion: "Condiciones e impactos ambientales." },
];

export async function seedInspectionTypes(): Promise<void> {
  for (const type of initialTypes) {
    await InspectionTypeModel.findOrCreate({
      where: { nombre: type.nombre },
      defaults: { ...type, activo: true },
    });
  }
}
