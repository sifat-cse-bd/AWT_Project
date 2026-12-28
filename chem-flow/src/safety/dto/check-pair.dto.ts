import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CheckPairDto {
  @ApiProperty({ example: 'CHM-1001' })
  @IsString()
  @IsNotEmpty()
  chemicalAId: string;

  @ApiProperty({ example: 'CHM-1010' })
  @IsString()
  @IsNotEmpty()
  chemicalBId: string;
}
