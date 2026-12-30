export const FILE_STORAGE = Symbol('FILE_STORAGE');

export interface FileStorage {
  savePrivateObject(
    key: string,
    file: Buffer,
    contentType: string,
  ): Promise<void>;
  createDownloadUrl(key: string): Promise<string>;
  deleteObject(key: string): Promise<void>;
}
