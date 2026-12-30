import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { ChemicalEntity } from '../chemicals/entities/chemical.entity.js';
import { Equipment } from '../equipments/entities/equipment.entity.js';
import { FILE_STORAGE, type FileStorage } from '../file-storage/file-storage.interface.js';
import { ItemImage } from './entities/item-image.entity.js';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';

interface UploadedImage { buffer: Buffer; size: number; originalname: string }

@Injectable()
export class CatalogMediaService {
  constructor(
    private readonly dataSource: DataSource,
    @Inject(FILE_STORAGE) private readonly storage: FileStorage,
    @InjectRepository(ItemImage) private readonly images: Repository<ItemImage>,
    @InjectRepository(ChemicalEntity) private readonly chemicals: Repository<ChemicalEntity>,
    @InjectRepository(Equipment) private readonly equipment: Repository<Equipment>,
    private readonly audit: AuditService,
  ) {}

  async list(kind: 'chemical' | 'equipment', id: string | number) {
    const owner = await this.findOwner(kind, id);
    const rows = await this.images.find({
      where: kind === 'chemical' ? { chemicalId: String(id) } : { equipmentId: Number(id) },
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
    });
    return Promise.all(rows.map(async (row) => ({
      id: row.id, chemicalId: row.chemicalId, equipmentId: row.equipmentId,
      mimeType: row.mimeType, originalName: row.originalName, isCover: row.isCover,
      sortOrder: row.sortOrder, createdAt: row.createdAt,
      url: await this.storage.createDownloadUrl(row.storageKey), owner,
    })));
  }

  async upload(kind: 'chemical' | 'equipment', id: string | number, file: UploadedImage | undefined, actor: AuthUser) {
    if (!file) throw new BadRequestException('Attach one image file.');
    const fileType = this.detectImageType(file.buffer);
    if (!fileType) throw new BadRequestException('Only JPG, PNG, or WebP image content is accepted.');
    if (file.size > 5 * 1024 * 1024) throw new BadRequestException('Image files must not exceed 5 MB.');
    await this.findOwner(kind, id);

    const imageId = randomUUID();
    const storageKey = `catalog/${kind}/${id}/${imageId}.${fileType.extension}`;
    await this.storage.savePrivateObject(storageKey, file.buffer, fileType.mimeType);
    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        if (kind === 'chemical') {
          await manager.getRepository(ChemicalEntity).findOne({ where: { id: String(id) }, lock: { mode: 'pessimistic_write' } });
        } else {
          await manager.getRepository(Equipment).findOne({ where: { equipId: Number(id) }, lock: { mode: 'pessimistic_write' } });
        }
        const repo = manager.getRepository(ItemImage);
        const ownerWhere = kind === 'chemical' ? { chemicalId: String(id) } : { equipmentId: Number(id) };
        const count = await repo.count({ where: ownerWhere });
        if (count >= 5) throw new BadRequestException('An item may have at most five images.');
        const originalName = file.originalname.replace(/[\\/]/g, '_').replaceAll('\0', '').slice(0, 255);
        const saved = await repo.save(repo.create({
          chemicalId: kind === 'chemical' ? String(id) : null,
          equipmentId: kind === 'equipment' ? Number(id) : null,
          storageKey, mimeType: fileType.mimeType,
          originalName,
          isCover: count === 0, sortOrder: count,
        }));
        await this.audit.logAction(manager, 'UPLOAD_CATALOG_IMAGE', actor.userId, saved.id,
          { kind, itemId: id, mimeType: saved.mimeType }, undefined);
        return saved;
      });
      return Object.assign(saved, { url: await this.storage.createDownloadUrl(saved.storageKey) });
    } catch (error) {
      await this.storage.deleteObject(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async setCover(id: string, actor: AuthUser) {
    return this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(ItemImage);
      const image = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      if (!image) throw new NotFoundException(`Image ${id} was not found.`);
      if (image.chemicalId) await repo.update({ chemicalId: image.chemicalId }, { isCover: false });
      if (image.equipmentId) await repo.update({ equipmentId: image.equipmentId }, { isCover: false });
      image.isCover = true;
      const saved = await repo.save(image);
      await this.audit.logAction(manager, 'SET_CATALOG_IMAGE_COVER', actor.userId, id,
        { chemicalId: image.chemicalId, equipmentId: image.equipmentId }, { updatedAt: new Date() });
      return saved;
    });
  }

  async remove(id: string, actor: AuthUser) {
    const image = await this.images.findOne({ where: { id } });
    if (!image) throw new NotFoundException(`Image ${id} was not found.`);
    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(ItemImage).delete(id);
      await this.audit.logAction(manager, 'DELETE_CATALOG_IMAGE', actor.userId, id,
        { chemicalId: image.chemicalId, equipmentId: image.equipmentId }, { deletedAt: new Date() });
      if (image.isCover) {
        const next = await manager.getRepository(ItemImage).findOne({
          where: image.chemicalId ? { chemicalId: image.chemicalId } : { equipmentId: image.equipmentId! },
          order: { sortOrder: 'ASC', createdAt: 'ASC' },
        });
        if (next) await manager.getRepository(ItemImage).update({ id: next.id }, { isCover: true });
      }
    });
    await this.storage.deleteObject(image.storageKey);
    return { message: 'Image removed.' };
  }

  private async findOwner(kind: 'chemical' | 'equipment', id: string | number) {
    const owner = kind === 'chemical'
      ? await this.chemicals.findOne({ where: { id: String(id) } })
      : await this.equipment.findOne({ where: { equipId: Number(id) } });
    if (!owner) throw new NotFoundException(`${kind} ${id} was not found.`);
    return owner;
  }

  private detectImageType(buffer: Buffer) {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { extension: 'jpg', mimeType: 'image/jpeg' };
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { extension: 'png', mimeType: 'image/png' };
    if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return { extension: 'webp', mimeType: 'image/webp' };
    return null;
  }
}
