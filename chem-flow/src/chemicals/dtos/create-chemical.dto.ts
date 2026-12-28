import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import {
  MeasuringUnit,
  PhysicalState,
  StorageCategory,
} from '../enums/chemical.enum.js';
import { HazardTagCode } from '../../safety/enums/compatibility.enum.js';

export class CreateChemicalDto {
  @ApiProperty({ example: 'Hydrochloric acid' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiProperty({ example: '7647-01-0' })
  @IsString()
  @Matches(/^\d{2,7}-\d{2}-\d$/, {
    message: 'casNumber must use the standard NNNNNN-NN-N CAS format.',
  })
  casNumber: string;

  @ApiPropertyOptional({ type: [String], example: ['muriatic acid'] })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  synonyms?: string[];

  @ApiPropertyOptional({ example: 'HCl' })
  @IsOptional()
  @IsString()
  chemicalFormula?: string;

  @ApiPropertyOptional({ example: '37%' })
  @IsOptional()
  @IsString()
  concentration?: string;

  @ApiProperty({ enum: PhysicalState, example: PhysicalState.LIQUID })
  @IsEnum(PhysicalState)
  physicalState: PhysicalState;

  @ApiProperty({ enum: StorageCategory, example: StorageCategory.ACID })
  @IsEnum(StorageCategory)
  storageCategory: StorageCategory;

  @ApiProperty({
    enum: HazardTagCode,
    isArray: true,
    example: [HazardTagCode.INORGANIC_ACID],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(HazardTagCode, { each: true })
  hazardTagCodes: HazardTagCode[];

  @ApiPropertyOptional({ enum: MeasuringUnit, example: MeasuringUnit.ML })
  @IsOptional()
  @IsEnum(MeasuringUnit)
  unit?: MeasuringUnit;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  lightSensitive?: boolean;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  minTempReq?: number;

  @ApiPropertyOptional({ example: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  maxTempReq?: number;

  @ApiPropertyOptional({ example: 'Causes severe skin burns and eye damage.' })
  @IsOptional()
  @IsString()
  sdsSummary?: string;

  @ApiPropertyOptional({ example: 'Store in original compatible container.' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 0.5, minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minThreshold?: number;
}
