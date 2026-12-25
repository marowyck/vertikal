import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import type { Readable } from 'node:stream';
import { CreateBucketCommand, DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Config } from './config.ts';

/** Where videos and files of clients live. */
export interface ObjectStorage {
  upload(key: string, file: string, contentType: string): Promise<void>;
  put(key: string, bytes: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  /** For files too large to hold in memory. */
  stream(key: string): Promise<Readable>;
  /** Removing something that is not there is not an error. */
  remove(keys: string[]): Promise<void>;
  /** Browsers show the file, or save it when asked to. */
  temporaryUrl(key: string, downloadName: string, options?: { save?: boolean }): Promise<{ url: string; expiresAt: Date }>;
}

export class S3Storage implements ObjectStorage {
  readonly #client: S3Client;
  /** Signs with the address clients use, since the host is part of the signature. */
  readonly #publicClient: S3Client;
  readonly #bucket: string;
  readonly #ttlSeconds: number;

  constructor(config: Config) {
    const options = {
      region: config.S3_REGION,
      forcePathStyle: true,
      credentials: { accessKeyId: config.S3_ACCESS_KEY_ID, secretAccessKey: config.S3_SECRET_ACCESS_KEY },
    };
    this.#client = new S3Client({ ...options, endpoint: config.S3_ENDPOINT });
    this.#publicClient = new S3Client({ ...options, endpoint: config.S3_PUBLIC_ENDPOINT ?? config.S3_ENDPOINT });
    this.#bucket = config.S3_BUCKET;
    this.#ttlSeconds = config.DOWNLOAD_URL_TTL_SECONDS;
  }

  async ensureBucket(): Promise<void> {
    try {
      await this.#client.send(new HeadBucketCommand({ Bucket: this.#bucket }));
    } catch (error) {
      if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode !== 404) throw error;
      await this.#client.send(new CreateBucketCommand({ Bucket: this.#bucket }));
    }
  }

  async upload(key: string, file: string, contentType: string): Promise<void> {
    const { size } = await stat(file);
    await this.#client.send(
      new PutObjectCommand({ Bucket: this.#bucket, Key: key, Body: createReadStream(file), ContentLength: size, ContentType: contentType }),
    );
  }

  async put(key: string, bytes: Buffer, contentType: string): Promise<void> {
    await this.#client.send(new PutObjectCommand({ Bucket: this.#bucket, Key: key, Body: bytes, ContentType: contentType }));
  }

  async get(key: string): Promise<Buffer> {
    const { Body } = await this.#client.send(new GetObjectCommand({ Bucket: this.#bucket, Key: key }));
    return Buffer.from(await Body!.transformToByteArray());
  }

  async stream(key: string): Promise<Readable> {
    return (await this.#client.send(new GetObjectCommand({ Bucket: this.#bucket, Key: key }))).Body as Readable;
  }

  async remove(keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => this.#client.send(new DeleteObjectCommand({ Bucket: this.#bucket, Key: key }))));
  }

  async temporaryUrl(key: string, downloadName: string, { save = false }: { save?: boolean } = {}): Promise<{ url: string; expiresAt: Date }> {
    const expiresAt = new Date(Date.now() + this.#ttlSeconds * 1000);
    const url = await getSignedUrl(
      this.#publicClient,
      new GetObjectCommand({ Bucket: this.#bucket, Key: key, ResponseContentDisposition: `${save ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(downloadName)}` }),
      { expiresIn: this.#ttlSeconds },
    );
    return { url, expiresAt };
  }
}
