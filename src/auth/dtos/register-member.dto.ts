import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ConsumerType } from '../../users/dto/create-user.dto.js';

export class RegisterMemberDto {
  @ApiProperty({ example: 'Ayesha Rahman' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'ayesha@example.com' })
  @IsEmail()
  @MaxLength(150)
  email: string;

  @ApiProperty({ example: 'StrongPass1!' })
  @IsString()
  @MinLength(6)
  @MaxLength(64)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*(?:\d|[^a-zA-Z0-9])).+$/)
  password: string;

  @ApiProperty({ enum: ConsumerType, example: ConsumerType.STUDENT })
  @IsEnum(ConsumerType)
  consumerType: ConsumerType;

  @ApiProperty({ example: '2000-05-15', description: 'ISO date of birth.' })
  @IsDateString()
  dateOfBirth: string;

  @ApiProperty({ required: false, example: true })
  @IsOptional()
  @IsBoolean()
  guardianConsent?: boolean;

  @ApiProperty({ required: false, example: 'Guardian Name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  guardianName?: string;

  @ApiProperty({ required: false, example: 'guardian@example.com' })
  @IsOptional()
  @IsEmail()
  @MaxLength(150)
  guardianEmail?: string;
}
