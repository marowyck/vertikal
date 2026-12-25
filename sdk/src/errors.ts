export interface FieldError {
  /** Where the problem is, such as `data.photos.0`. */
  path: string;
  message: string;
}

/** The API refused the request, or could not be reached (`code` is then `network_error`). */
export class VertikalError extends Error {
  readonly code: string;
  /** HTTP status, or 0 when there was no answer. */
  readonly status: number;
  readonly fields: FieldError[];
  /** Seconds to wait before trying again, when the API says so. */
  readonly retryAfter: number | undefined;

  constructor(message: string, details: { code: string; status: number; fields?: FieldError[]; retryAfter?: number; cause?: unknown }) {
    const { fields = [] } = details;
    super(fields.length ? `${message} (${fields.map(({ path, message: reason }) => `${path}: ${reason}`).join('; ')})` : message, { cause: details.cause });
    this.name = 'VertikalError';
    this.code = details.code;
    this.status = details.status;
    this.fields = fields;
    this.retryAfter = details.retryAfter;
  }
}

/** The video was accepted but could not be made. It did not count towards the month. */
export class VideoFailedError extends Error {
  readonly videoId: string;
  readonly code: string;

  constructor(videoId: string, failure: { code: string; message: string }) {
    super(failure.message);
    this.name = 'VideoFailedError';
    this.videoId = videoId;
    this.code = failure.code;
  }
}

/** The video did not finish in the time given to `waitUntilReady`. It may still finish later. */
export class WaitTimeoutError extends Error {
  readonly videoId: string;

  constructor(videoId: string, milliseconds: number) {
    super(`Video ${videoId} was not ready after ${Math.round(milliseconds / 1000)} seconds`);
    this.name = 'WaitTimeoutError';
    this.videoId = videoId;
  }
}
