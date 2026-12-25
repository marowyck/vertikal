export const ACTIONS = [
  'client_invited', 'member_invited', 'member_role', 'member_removed', 'key_created', 'key_revoked', 'webhook_rotated', 'limits_changed',
  'client_suspended', 'client_resumed', 'client_closed', 'admin_created',
] as const;
export type Action = (typeof ACTIONS)[number];

export type Actor = { kind: 'admin' | 'member'; email: string } | { kind: 'command' };

/** Something worth remembering. Details are few and small: never secrets, nor what is inside videos. */
export interface NewEvent {
  actor: Actor;
  action: Action;
  clientId?: string;
  details?: Record<string, string | number | null>;
}

export interface EventView {
  id: string;
  at: Date;
  actorKind: Actor['kind'];
  actor: string | null;
  clientId: string | null;
  clientName: string | null;
  action: Action;
  details: Record<string, string | number | null>;
}
