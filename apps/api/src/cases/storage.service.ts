import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { createReadStream } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import type { Readable } from 'node:stream';
import { env } from '../config/env';

/**
 * File storage port. LocalStorageService writes to a folder (development, single-node installs).
 * R2StorageService keeps the files in a Cloudflare R2 bucket. STORAGE_DRIVER picks one.
 */
export abstract class StorageService {
  abstract put(tenantId: string, data: Buffer): Promise<string>;
  abstract get(storageKey: string): Promise<Readable>;
  abstract remove(storageKey: string): Promise<void>;
}

@Injectable()
export class LocalStorageService extends StorageService {
  private readonly root = resolve(env().STORAGE_DIR);

  /** Keys are generated here, never taken from user input, and are checked to stay under the storage root. */
  private path(storageKey: string): string {
    const full = resolve(this.root, storageKey);
    if (!full.startsWith(this.root + sep)) throw new Error('Storage key escapes the storage root');
    return full;
  }

  async put(tenantId: string, data: Buffer): Promise<string> {
    const storageKey = join(tenantId, randomUUID());
    const full = this.path(storageKey);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, data, { mode: 0o600 });
    return storageKey;
  }

  async get(storageKey: string): Promise<Readable> {
    return createReadStream(this.path(storageKey));
  }

  async remove(storageKey: string): Promise<void> {
    await rm(this.path(storageKey), { force: true });
  }
}

/**
 * Cloudflare R2, through its S3-compatible API. Files are private: they are only ever read back through this server,
 * after the case's access checks, never through a public bucket address. Keys are generated here, as for local disk.
 */
@Injectable()
export class R2StorageService extends StorageService {
  private readonly bucket = env().R2_BUCKET!;
  private readonly client = new S3Client({
    region: 'auto',
    endpoint: env().R2_ENDPOINT ?? `https://${env().R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    forcePathStyle: true,
    credentials: { accessKeyId: env().R2_ACCESS_KEY_ID!, secretAccessKey: env().R2_SECRET_ACCESS_KEY! },
    // R2 does not take the extra checksum headers newer SDK versions add by default.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
  });

  async put(tenantId: string, data: Buffer): Promise<string> {
    const storageKey = `${tenantId}/${randomUUID()}`;
    await this.putAt(storageKey, data);
    return storageKey;
  }

  /** Writes under a key that already exists in the database. Used when moving files from local disk. */
  async putAt(storageKey: string, data: Buffer): Promise<void> {
    await this.client.send(new PutObjectCommand({ Bucket: this.bucket, Key: storageKey, Body: data, ContentType: 'application/octet-stream' }));
  }

  async get(storageKey: string): Promise<Readable> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: storageKey }));
    return res.Body as Readable;
  }

  async remove(storageKey: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: storageKey }));
  }
}

/** The storage the settings ask for. */
export const storageProvider = { provide: StorageService, useFactory: (): StorageService => (env().STORAGE_DRIVER === 'r2' ? new R2StorageService() : new LocalStorageService()) };
