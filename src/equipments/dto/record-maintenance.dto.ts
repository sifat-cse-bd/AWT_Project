import { Type } from 'class-transformer';
import { IsDateString, IsNotEmpty, IsNumber, IsString, MaxLength, Min } from 'class-validator';

export class RecordMaintenanceDto {
  @IsDateString() maintenanceDate: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) cost: number;
  @IsString() @IsNotEmpty() @MaxLength(4000) description: string;
}
