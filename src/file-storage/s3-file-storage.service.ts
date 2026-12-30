import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { FileStorage } from './file-storage.interface.js';

@Injectable()
export class S3FileStorageService implements FileStorage {
  private readonly client: S3Client;

  constructor(private readonly configService: ConfigService) {
    const accessKeyId = configService.get<string>('S3_ACCESS_KEY_ID');
    const secretAccessKey = configService.get<string>('S3_SECRET_ACCESS_KEY');

    if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
      throw new Error(
        'Set both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY, or neither.',
      );
    }

    this.client = new S3Client({
      region: configService.get<string>('S3_REGION', 'us-east-1'),
      endpoint: configService.get<string>('S3_ENDPOINT'),
      forcePathStyle:
        configService.get<string>('S3_FORCE_PATH_STYLE') === 'true',
      credentials:
        accessKeyId && secretAccessKey
          ? { accessKeyId, secretAccessKey }
          : undefined,
    });
  }

  async savePrivateObject(
    key: string,
    file: Buffer,
    contentType: string,
  ): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.getBucketName(),
        Key: key,
        Body: file,
        ContentType: contentType,
      }),
    );
  }

  async createDownloadUrl(key: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.getBucketName(),
      Key: key,
    });
    return getSignedUrl(this.client, command, { expiresIn: 300 });
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.getBucketName(),
        Key: key,
      }),
    );
  }

  private getBucketName(): string {
    const bucket = this.configService.get<string>('S3_BUCKET')?.trim();
    if (!bucket) {
      throw new ServiceUnavailableException(
        'Private document storage is not configured.',
      );
    }
    return bucket;
  }
}
