import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { CompatibilitySeverity } from '../enums/compatibility.enum.js';

export class UpsertChemicalPairOverrideDto {
  @IsString()
  @IsNotEmpty()
  chemicalAId: string;

  @IsString()
  @IsNotEmpty()
  chemicalBId: string;

  @IsEnum(CompatibilitySeverity)
  severity: CompatibilitySeverity;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  reason: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  recommendation: string;
}
