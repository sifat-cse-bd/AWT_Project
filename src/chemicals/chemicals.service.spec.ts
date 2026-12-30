import { DataSource, getMetadataArgsStorage } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';
import { AuditService } from '../audit/audit.service.js';
import { AuditLog } from '../audit/entities/audit-log.entity.js';
import { HazardTagEntity } from '../safety/entities/hazard-tag.entity.js';
import { ChemicalsService } from './chemicals.service.js';
import { ChemicalEntity } from './entities/chemical.entity.js';

describe('Chemical soft deletion', () => {
  it('maps the TypeORM delete date to the column in the migration', () => {
    const columns = getMetadataArgsStorage().filterColumns(ChemicalEntity);
    expect(columns.find((column) => column.mode === 'deleteDate')).toMatchObject({
      propertyName: 'deletedAt',
      options: { name: 'deleted_at', type: 'timestamptz', nullable: true },
    });
  });

  it('does not reuse the last ID when its chemical is archived', async () => {
    const source = new DataSource({ type: 'postgres' });
    const chemicals = source.getRepository(ChemicalEntity);
    vi.spyOn(chemicals, 'find').mockImplementation(async (options) => {
      const last = new ChemicalEntity();
      last.id = options?.withDeleted ? 'CHM-1013' : 'CHM-1012';
      return [last];
    });
    const service = new ChemicalsService(
      source,
      chemicals,
      source.getRepository(HazardTagEntity),
      new AuditService(source.getRepository(AuditLog)),
    );

    await expect(service.generateId()).resolves.toBe('CHM-1014');
  });
});
