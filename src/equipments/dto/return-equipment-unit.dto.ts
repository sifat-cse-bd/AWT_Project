import { IsBoolean, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ReturnEquipmentUnitDto {
  @IsString() @IsNotEmpty() @MaxLength(4000) condition: string;
  @IsBoolean() damaged: boolean;
}
