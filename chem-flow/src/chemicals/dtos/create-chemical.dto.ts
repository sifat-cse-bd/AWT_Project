import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { HazardLevel } from "../entities/chemical.entity.js";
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

export class CreateChemicalDto{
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

//   @ApiProperty({
//     enum: HazardTagCode,
//     isArray: true,
//     example: [HazardTagCode.INORGANIC_ACID],
//   })
//   @IsArray()
//   @ArrayNotEmpty()
//   @ArrayUnique()
//   @IsEnum(HazardTagCode, { each: true })
//   hazardTagCodes: HazardTagCode[];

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








///Old codes are below

    // @IsString()
    // @IsNotEmpty()
    // @ApiProperty({description:'Chemical name',example:'Ethanol'})
    // name:string;

    // @IsString()
    // @IsOptional()
    // @ApiProperty({description: 'Chemical description',example: 'Flammable solvent', required:false,nullable:true})
    // description?:string |null;

    // @IsNotEmpty({message:'Please specify chemical hazard level for compliance'})
    // @IsEnum(HazardLevel)
    // @ApiProperty({description:'Chemical Safety Level.',example:'LOW',})
    // hazardLevel:HazardLevel;

    // @IsNumber()
    // @Type(()=>Number)
    // @Min(0.1, {message:'Minimum quantity should be 0.1 of any unit'})
    // @ApiProperty({
    //     description:'Current quantity of this chemical',
    //     example:'10'
    // })
    // currentQty:number;

    // @IsNumber()
    // @Type(()=>Number)
    // @ApiProperty({description:'Minimum quantity in stock before alerting',example:'10'})
    // minStockQty:number;

    // @IsString()
    // @IsNotEmpty()
    // @ApiProperty({description:'Unit of chemical quantity',example:'mL'})
    // unit:string;

    // @IsDateString()
    // @IsNotEmpty({message:'Please specify expiry date for compliance'})
    // @IsOptional()
    // @ApiProperty({
    //     description:'Expiry Date (ISO 8601 Format: YYYY-MM-DD)',
    //     example:'2027-11-28',
    //     required:true
    // })
    // @Matches(/^\d{4}-\d{2}-\d{2}$/, {message:'Expiry date must follow YYYY-MM-DD format'})
    // expiryDate:string;

    // @IsBoolean()
    // @ApiProperty({
    //     description:'Whether the chemical is currently available',
    //     example:true,
    //     default:true
    // })
    // availability:boolean;

    // @IsInt()
    // @ApiProperty({
    //     description: 'ID of the storage location where this chemical is stored',
    //     example: 1,
    // })
    // storeId:number;


    // @IsOptional()
    // @IsInt()
    // @ApiProperty({
    //     description:'Whether the chemical is currently booked',
    //     example:'1',
    //     required:false,
    //     nullable:true
    // })
    // bookingId?:number|null;

    // @IsOptional()
    // @IsInt()
    // @ApiProperty({
    //     description:'userId of Lab Assistant responsible for this chemical',
    //     example:'LAB-001',
    //     required:false,
    //     nullable:true
    // })
    // userId?:number|null;
}
