export interface User {
  id: number;
  fullName: string;
  email: string;
  passwordHash: string;
  phone: string;
  position: string;
  assignedZone: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type PublicUser = Omit<User, "passwordHash">;

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _passwordHash, ...publicUser } = user;
  return publicUser;
}
