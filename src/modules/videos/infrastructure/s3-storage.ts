import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { CreateBucketCommand, DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Config } from '../../../shared/config.ts';
import type { VideoStorage } from '../application/ports.ts';

export class S3Storage implements VideoStorage {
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

  async remove(keys: string[]): Promise<void> {
    await Promise.all(keys.map((key) => this.#client.send(new DeleteObjectCommand({ Bucket: this.#bucket, Key: key }))));
  }

  async temporaryUrl(key: string, downloadName: string): Promise<{ url: string; expiresAt: Date }> {
    const expiresAt = new Date(Date.now() + this.#ttlSeconds * 1000);
    const url = await getSignedUrl(
      this.#publicClient,
      new GetObjectCommand({ Bucket: this.#bucket, Key: key, ResponseContentDisposition: `inline; filename="${downloadName}"` }),
      { expiresIn: this.#ttlSeconds },
    );
    return { url, expiresAt };
  }
}
