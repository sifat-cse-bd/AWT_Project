import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsNumber,
  Min,
  IsEnum,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { StorageType, LightCondition } from '../enum/storage.enum.js';
import { CabinetType } from '../../safety/enums/compatibility.enum.js';

export class CreateStorageDto {
  @ApiProperty({ example: 'Corrosive Safety Cabinet, Lab Fridge 1' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'Main Building' })
  @IsOptional() @IsString() @IsNotEmpty()
  buildingName?: string;

  @ApiPropertyOptional({ example: 'Chemistry Lab 1' })
  @IsOptional() @IsString() @IsNotEmpty()
  roomName?: string;

  @ApiPropertyOptional({ example: 'uuid-of-parent-location', nullable: true })
  @IsOptional() @IsString()
  parentId?: string;

  @ApiProperty({ example: 5, default: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  shelfNumber: number = 5;

  @ApiProperty({
    enum: Object.values(StorageType),
    enumName: 'StorageType',
    example: StorageType.FREEZER,
    description:
      'Allowed values: CABINET, OPEN_RACK, FRIDGE, EXPLOSION_FRIDGE, FREEZER, DESICCATOR, FUME_HOOD, GAS_RACK.',
  })
  @IsEnum(StorageType)
  @IsNotEmpty()
  type: StorageType;

  @ApiProperty({
    enum: Object.values(LightCondition),
    enumName: 'LightCondition',
    example: LightCondition.DARK,
    description: 'Allowed values: LIGHT, DARK.',
  })
  @IsEnum(LightCondition)
  @IsNotEmpty()
  lightCondition: LightCondition;

  @ApiPropertyOptional({
    enum: CabinetType,
    nullable: true,
    description: 'Required when type is CABINET.',
  })
  @ValidateIf(
    (dto: CreateStorageDto) =>
      dto.type === StorageType.CABINET || dto.cabinetType != null,
  )
  @IsEnum(CabinetType)
  cabinetType?: CabinetType;

  // @ApiProperty({
  //   enum: AllowedCategory,
  //   example: AllowedCategory.FLAMMABLE,
  // })
  // @IsEnum(AllowedCategory)
  // @IsNotEmpty()
  // allowedCategory: AllowedCategory;

  @ApiPropertyOptional({ example: 5.5, nullable: true, default: null })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minTemp: number | null = null;

  @ApiPropertyOptional({ example: 25, nullable: true, default: null })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxTemp: number | null = null;

  @ApiPropertyOptional({
    example: 'Upper Glass Door - Shelf 1',
  })
  @IsString()
  @IsOptional()
  description?: string;
}
