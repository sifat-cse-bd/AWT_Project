import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateStorageDto } from './create-storage.dto.js';
import { CabinetType } from '../../safety/enums/compatibility.enum.js';
import { LightCondition, StorageType } from '../enum/storage.enum.js';

describe('CreateStorageDto', () => {
  const validStorage = {
    name: 'Lab fridge',
    type: StorageType.FRIDGE,
    lightCondition: LightCondition.DARK,
  };

  it('defaults the shelf count and accepts a non-cabinet storage without cabinetType', async () => {
    const dto = plainToInstance(CreateStorageDto, validStorage);

    expect(dto.shelfNumber).toBe(5);
    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects fractional shelf counts', async () => {
    const dto = plainToInstance(CreateStorageDto, {
      ...validStorage,
      shelfNumber: 2.5,
    });

    expect(await validate(dto)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'shelfNumber',
          constraints: expect.objectContaining({ isInt: expect.any(String) }),
        }),
      ]),
    );
  });

  it('requires a valid cabinetType for cabinets', async () => {
    const dto = plainToInstance(CreateStorageDto, {
      ...validStorage,
      type: StorageType.CABINET,
    });

    expect(await validate(dto)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'cabinetType',
          constraints: expect.objectContaining({ isEnum: expect.any(String) }),
        }),
      ]),
    );
  });

  it('rejects invalid cabinetType values on other storage types', async () => {
    const dto = plainToInstance(CreateStorageDto, {
      ...validStorage,
      cabinetType: 'INVALID',
    });

    expect(await validate(dto)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          property: 'cabinetType',
          constraints: expect.objectContaining({ isEnum: expect.any(String) }),
        }),
      ]),
    );
  });

  it('accepts a valid cabinetType for cabinets', async () => {
    const dto = plainToInstance(CreateStorageDto, {
      ...validStorage,
      type: StorageType.CABINET,
      cabinetType: CabinetType.ACID,
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });
});
