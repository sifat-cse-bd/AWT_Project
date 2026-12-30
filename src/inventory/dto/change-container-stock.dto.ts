import { IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class ChangeContainerStockDto {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 3 }) @Min(0.001) quantity: number;
  @IsString() @MaxLength(1000) reason: string;
  @IsOptional() @IsString() locationId?: string;
  @IsOptional() @IsString() shelfId?: string;
}

export class AdjustContainerStockDto {
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) quantityAfter: number;
  @IsString() @MaxLength(1000) reason: string;
}
