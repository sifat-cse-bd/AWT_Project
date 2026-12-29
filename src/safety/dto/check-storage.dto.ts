import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CheckStorageDto {
  @ApiProperty({ example: 'CHM-1001' })
  @IsString()
  @IsNotEmpty()
  chemicalId: string;

  @ApiProperty({ example: 'a0f4e849-8c6f-4f66-99bb-2f74b0e14811' })
  @IsString()
  @IsNotEmpty()
  locationId: string;
}
