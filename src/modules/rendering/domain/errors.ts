export class RenderError extends Error {
  readonly code: 'render_timeout' | 'render_failed';

  constructor(code: RenderError['code'], message: string) {
    super(message);
    this.name = 'RenderError';
    this.code = code;
  }
}
