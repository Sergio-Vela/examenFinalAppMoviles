import { Inspection, InspectionPhoto, NewInspection } from "../entities/inspection";
import { User } from "../entities/user";

export interface NewPhoto {
  filename: string;
  url: string;
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: number): Promise<User | null>;
  create(input: Omit<User, "id" | "createdAt" | "updatedAt">): Promise<User>;
  updateProfile(id: number, input: Pick<User, "fullName" | "phone" | "position" | "assignedZone">): Promise<User | null>;
}

export interface InspectionTypeRepository {
  findActive(): Promise<import("../entities/inspection-type").InspectionType[]>;
  existsActive(id: number): Promise<boolean>;
}

export interface InspectionRepository {
  create(
    userId: number,
    input: NewInspection,
    photos: NewPhoto[],
    prefix: string,
  ): Promise<Inspection>;
  listOwned(userId: number, status?: Inspection["status"]): Promise<Inspection[]>;
  findOwned(userId: number, id: number): Promise<Inspection | null>;
  findOwnedPhoto(userId: number, identifier: string): Promise<InspectionPhoto | null>;
  deleteOwnedTransaction(
    userId: number,
    id: number,
    beforeDelete: (photos: InspectionPhoto[]) => Promise<void>,
  ): Promise<InspectionPhoto[] | null>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  compare(password: string, passwordHash: string): Promise<boolean>;
}

export interface TokenService {
  sign(userId: number): string;
  verify(token: string): number;
  getExpirationSeconds(): number;
}

export interface PhotoStorage {
  commitTemporary(files: Array<{ path: string; originalname: string; mimetype: string }>): Promise<NewPhoto[]>;
  removeCommitted(photos: NewPhoto[]): Promise<void>;
  moveToQuarantine(photos: InspectionPhoto[]): Promise<string[]>;
  restoreFromQuarantine(quarantinePaths: string[]): Promise<void>;
  purgeQuarantine(quarantinePaths: string[]): Promise<void>;
  getPhysicalPath(filename: string): string;
}
