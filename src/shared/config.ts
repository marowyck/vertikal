import { z } from 'zod';

const integer = (fallback: number, min = 1) => z.coerce.number().int().min(min).default(fallback);
const optionalText = z.string().trim().default('');

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
    HOST: z.string().default('0.0.0.0'),
    PORT: integer(3400),
    LOG_LEVEL: z.string().default('info'),
    /** Number of reverse proxies in front of the API. 0 ignores X-Forwarded-For. */
    TRUSTED_PROXIES: integer(0, 0),
    PUBLIC_URL: z.url().default('http://localhost:3400'),
    CONTACT_EMAIL: optionalText,
    PUBLIC_DEMO_KEY: optionalText,
    /** Who operates the service, as written in the legal pages. */
    LEGAL_NAME: optionalText,
    LEGAL_ID: optionalText,
    LEGAL_ADDRESS: optionalText,
    LEGAL_JURISDICTION: optionalText,

    /** smtp://user:password@host:587. Without it nobody receives links to sign in, and the command line creates them. */
    SMTP_URL: z.url({ protocol: /^smtps?$/ }).optional(),
    MAIL_FROM: optionalText,

    DATABASE_URL: z.string().min(1),
    REDIS_URL: z.string().min(1),
    ENCRYPTION_KEY: z
      .string()
      .refine((value) => Buffer.from(value, 'base64').length === 32, 'Must be 32 bytes in base64 (openssl rand -base64 32)'),

    S3_ENDPOINT: z.url(),
    /** Address written in download links, when clients reach the storage by another name. */
    S3_PUBLIC_ENDPOINT: z.url().optional(),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().min(3),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
    DOWNLOAD_URL_TTL_SECONDS: integer(3600, 60),

    RENDER_CONCURRENCY: integer(1),
    RENDER_TIMEOUT_SECONDS: integer(180, 1),
    PREVIEW_CONCURRENCY: integer(2),
    PREVIEW_TIMEOUT_SECONDS: integer(25),
    PREVIEWS_PER_MINUTE: integer(20),
    /** Days until files and submitted data of a finished video are erased. 0 keeps them for ever. */
    VIDEO_RETENTION_DAYS: integer(30, 0),
    DOWNLOAD_TIMEOUT_SECONDS: integer(20),
    MAX_IMAGE_MB: integer(15),
    MAX_AUDIO_MB: integer(20),
    MAX_IMAGE_MEGAPIXELS: integer(50),
    /** Space for the photos, logos and music each client uploads. */
    FILES_MB_PER_CLIENT: integer(500),

    /** host:port pairs allowed to be internal, for local development and tests only. */
    ALLOW_INTERNAL_HOSTS: optionalText.transform((value) => value.split(',').map((item) => item.trim()).filter(Boolean)),
  })
  .refine((config) => !config.SMTP_URL || config.MAIL_FROM, { path: ['MAIL_FROM'], message: 'Is required together with SMTP_URL' })
  .refine((config) => config.NODE_ENV !== 'production' || config.ALLOW_INTERNAL_HOSTS.length === 0, {
    path: ['ALLOW_INTERNAL_HOSTS'],
    message: 'Cannot be used in production: it disables the protection against requests to internal addresses',
  });

export type Config = z.output<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  // An empty line in .env means "not set".
  const result = schema.safeParse(Object.fromEntries(Object.entries(env).filter(([, value]) => value !== '')));
  if (result.success) return result.data;
  throw new Error(`Invalid configuration:\n${result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n')}`);
}

/** The operator named in the legal pages. Null while something is missing, or when videos never expire, which those texts do not describe. */
export function legalIdentity(config: Config) {
  const legal = {
    name: config.LEGAL_NAME, id: config.LEGAL_ID, address: config.LEGAL_ADDRESS, jurisdiction: config.LEGAL_JURISDICTION,
    email: config.CONTACT_EMAIL, retention: config.VIDEO_RETENTION_DAYS,
  };
  return Object.values(legal).every(Boolean) ? legal : null;
}
