export const ROLES = ['owner', 'member'] as const;
export type Role = (typeof ROLES)[number];

export const LANGUAGES = ['en', 'pt-BR', 'es', 'fr', 'de', 'it', 'ja'] as const;
export type Language = (typeof LANGUAGES)[number];

interface Person {
  id: string;
  email: string;
  language: Language;
}
/** Someone who works for a client. */
export interface Member extends Person {
  kind: 'member';
  clientId: string;
  role: Role;
}
/** Someone who runs the installation. */
export interface Admin extends Person {
  kind: 'admin';
}
export type Account = Member | Admin;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
