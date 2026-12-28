
import {
    IsString,
    IsNotEmpty,
    IsOptional,
    IsNumber,
    IsInt,
    IsBoolean,
    Min,
    MaxLength,
} from 'class-validator';

import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateShelveDto {

    @ApiProperty({ example: false, default: false })
    @IsOptional()
    @IsBoolean()
    hasSpillTray: boolean = false;


    @ApiPropertyOptional({
        example: 'For storing chemical containers.',
        nullable: true,
    })
    @IsOptional()
    @IsString()
    description?: string | null;
}
