import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CheckoutEquipmentUnitDto {
  @IsString() @IsNotEmpty() @MaxLength(4000) condition: string;
}
