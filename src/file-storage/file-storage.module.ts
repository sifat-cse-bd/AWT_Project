import { Module } from '@nestjs/common';
import { S3FileStorageService } from './s3-file-storage.service.js';
import { FILE_STORAGE } from './file-storage.interface.js';

@Module({
  providers: [
    S3FileStorageService,
    { provide: FILE_STORAGE, useExisting: S3FileStorageService },
  ],
  exports: [FILE_STORAGE],
})
export class FileStorageModule {}
