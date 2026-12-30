import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class ReceiveContainerDto {
  @IsString() @IsNotEmpty() chemicalId: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 3 }) @Min(0.001) quantity: number;
  @IsString() @IsNotEmpty() @MaxLength(16) unit: string;
  @IsString() @IsNotEmpty() locationId: string;
  @IsOptional() @IsString() shelfId?: string;
  @IsOptional() @IsString() @MaxLength(120) batchNumber?: string;
  @IsOptional() @IsDateString() expiresOn?: string;
  @IsString() @IsNotEmpty() @MaxLength(1000) reason: string;
}
