export interface FieldError {
  path: string;
  message: string;
}

/** An expected failure, safe to show to the client. The HTTP status is decided at the edge. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly fields: FieldError[] | undefined;

  constructor(code: ErrorCode, message: string, fields?: FieldError[]) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.fields = fields;
  }
}

export type ErrorCode =
  | 'validation_failed'
  | 'unauthorized'
  | 'rate_limited'
  | 'monthly_limit_reached'
  | 'idempotency_conflict'
  | 'not_found'
  | 'video_rendering'
  | 'preview_unavailable'
  | 'media_blocked'
  | 'media_unavailable'
  | 'media_invalid'
  | 'render_failed'
  | 'account_suspended'
  | 'forbidden'
  | 'link_invalid'
  | 'email_taken'
  | 'email_unavailable'
  | 'last_owner'
  | 'file_in_use'
  | 'storage_full'
  | 'too_many_brands'
  | 'too_many_keys';
