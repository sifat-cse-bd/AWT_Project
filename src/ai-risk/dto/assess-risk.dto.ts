import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';

class ChemicalRiskInputDto {
  @IsString() @IsNotEmpty() @MaxLength(50) registryId: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) quantity?: number;
  @IsOptional() @IsString() @MaxLength(16) unit?: string;
}

export class AssessRiskDto {
  @IsString() @IsNotEmpty() @MaxLength(5000) purpose: string;
  @IsString() @IsNotEmpty() @MaxLength(10000) procedure: string;
  @IsOptional() @Type(() => Number) @IsNumber() temperatureC?: number;
  @IsOptional() @Type(() => Number) @IsNumber() pressureKpa?: number;
  @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => ChemicalRiskInputDto)
  chemicals: ChemicalRiskInputDto[];
  @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) equipment: string[];
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) bookingId?: number;
}
