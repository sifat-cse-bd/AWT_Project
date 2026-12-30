import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateEquipmentUnitDto {
  @IsString() @IsNotEmpty() @MaxLength(120) serialNumber: string;
  @IsOptional() @IsString() condition?: string;
  @IsOptional() @IsString() storageId?: string;
}
