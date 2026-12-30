import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateMemberProfileDto {
  @ApiProperty({ example: '2000-05-15', description: 'ISO date of birth.' })
  @IsDateString()
  dateOfBirth: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Required for members under 18.',
  })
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
  @IsEmail()
  @MaxLength(150)
  guardianEmail?: string;
}
