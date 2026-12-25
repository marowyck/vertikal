/** A client-supplied file could not be used. The message is safe to show and names no internal address. */
export class MediaError extends Error {
  readonly code: 'media_blocked' | 'media_unavailable' | 'media_invalid';
  /** Network trouble may go away; a wrong file will not. */
  readonly retryable: boolean;

  constructor(code: MediaError['code'], message: string, retryable = false) {
    super(message);
    this.name = 'MediaError';
    this.code = code;
    this.retryable = retryable;
  }
}
