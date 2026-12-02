import { describe, expect, it } from "vitest";
import { businessDateNow, assertInspectionDate, isValidCalendarDate } from "../src/domain/services/calendar-date";
import { formatInspectionCode } from "../src/domain/services/inspection-code";
import { validateInspectionRules } from "../src/domain/services/inspection-rules";
import { NewInspection } from "../src/domain/entities/inspection";
import { AppError } from "../src/domain/errors/app-error";

const conforme: NewInspection = {
  inspectionTypeId: 1,
  siteName: "Mercado Central",
  inspectionDate: "2026-12-01",
  status: "Conforme",
  severity: null,
  observations: null,
  requiresFollowUp: false,
  followUpDate: null,
};

describe("business calendar dates", () => {
  it("uses the Guatemala calendar independently from UTC day boundaries", () => {
    expect(businessDateNow(new Date("2026-12-02T05:30:00.000Z"))).toBe("2026-12-01");
    expect(businessDateNow(new Date("2026-12-02T06:30:00.000Z"))).toBe("2026-12-02");
  });

  it("rejects impossible dates and future dates in the business calendar", () => {
    expect(isValidCalendarDate("2026-02-29")).toBe(false);
    expect(isValidCalendarDate("2024-02-29")).toBe(true);
    expect(() => assertInspectionDate("2026-12-02", new Date("2026-12-02T05:30:00.000Z"))).toThrow(AppError);
  });
});

describe("global inspection code formatting", () => {
  it("pads the global sequence and refuses values outside 001-999", () => {
    expect(formatInspectionCode("3330", 1)).toBe("INS-3330-001");
    expect(formatInspectionCode("3330", 99)).toBe("INS-3330-099");
    expect(formatInspectionCode("3330", 999)).toBe("INS-3330-999");
    expect(() => formatInspectionCode("3330", 1000)).toThrow("Se agotó");
    expect(() => formatInspectionCode("33", 1)).toThrow("prefijo");
    expect(() => formatInspectionCode("4444", 1)).toThrow("prefijo");
  });
});

describe("inspection business rules", () => {
  it("accepts a valid conforme inspection and requires two photos for critical severity", () => {
    expect(() => validateInspectionRules(conforme, [{}])).not.toThrow();
    expect(() => validateInspectionRules({
      ...conforme,
      status: "No conforme",
      severity: "Crítica",
      observations: "Se necesita corregir esta condición.",
    }, [{}])).toThrow(AppError);
    expect(() => validateInspectionRules({
      ...conforme,
      status: "No conforme",
      severity: "Crítica",
      observations: "Se necesita corregir esta condición.",
    }, [{}, {}])).not.toThrow();
  });

  it("requires follow-up dates after inspection and observations for nonconformities", () => {
    expect(() => validateInspectionRules({
      ...conforme,
      status: "No conforme",
      severity: "Alta",
      observations: "Observación suficientemente extensa.",
    }, [{}])).not.toThrow();
    expect(() => validateInspectionRules({
      ...conforme,
      status: "No conforme",
      severity: "Alta",
      observations: "Muy corto",
    }, [{}])).toThrow(AppError);
    expect(() => validateInspectionRules({
      ...conforme,
      requiresFollowUp: true,
      followUpDate: "2026-12-01",
    }, [{}])).toThrow(AppError);
  });
});
