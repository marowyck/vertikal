import { createTransport, type Transporter } from 'nodemailer';
import type { Mailer, Message } from '../application/ports.ts';

export class SmtpMailer implements Mailer {
  readonly #transport: Transporter;
  readonly #from: string;

  constructor(url: string, from: string) {
    this.#transport = createTransport(url, { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 } as object);
    this.#from = from;
  }

  async send(message: Message): Promise<void> {
    await this.#transport.sendMail({ from: this.#from, ...message, disableFileAccess: true, disableUrlAccess: true });
  }

  close(): void {
    this.#transport.close();
  }
}
