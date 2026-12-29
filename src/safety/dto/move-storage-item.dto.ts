import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class MoveStorageItemDto {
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
}
