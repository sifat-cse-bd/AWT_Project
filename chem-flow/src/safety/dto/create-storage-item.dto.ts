import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class CreateStorageItemDto {
  @ApiProperty({ example: 'CHM-1001' })
  @IsString()
  @IsNotEmpty()
  chemicalId: string;

  @ApiProperty({ example: 'a0f4e849-8c6f-4f66-99bb-2f74b0e14811' })
  @IsUUID()
  locationId: string;

  @ApiPropertyOptional({
    example: '64d5af75-a8f5-4e16-bc73-4e20e14433d2',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  shelfId?: string | null;

  @ApiPropertyOptional({ example: 1.5, minimum: 0.001 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.001)
  quantity?: number | null;

  @ApiPropertyOptional({ example: 'L' })
  @IsOptional()
  @IsString()
  quantityUnit?: string | null;
}
