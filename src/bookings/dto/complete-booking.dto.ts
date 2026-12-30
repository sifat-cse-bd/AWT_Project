import { ArrayMaxSize, IsArray, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class ChemicalUsageDto {
  @IsString() @MaxLength(50) chemicalId: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) quantity: number;
}

export class CompleteBookingDto {
  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => ChemicalUsageDto)
  chemicalsUsed?: ChemicalUsageDto[];
}
