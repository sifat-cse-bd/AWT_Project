import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ConsumerType } from '../../users/dto/create-user.dto.js';

export class GoogleLoginDto {
  @ApiProperty({
    description: 'Google ID token from the client-side sign-in flow.',
  })
  @IsString()
  @IsNotEmpty()
  idToken: string;

  @ApiPropertyOptional({ enum: ConsumerType, example: ConsumerType.STUDENT })
  @IsOptional()
  @IsEnum(ConsumerType)
  consumerType?: ConsumerType;

  @ApiPropertyOptional({
    example: '2000-05-15',
    description: 'Required the first time a Google account registers.',
  })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  guardianConsent?: boolean;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  guardianName?: string;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  guardianEmail?: string;
}
