import {
  IsString,
  IsNotEmpty,
  IsEmail,
  IsEnum,
  MinLength,
  MaxLength,
  IsOptional,
  IsBoolean,
  Matches,
  ValidateIf,
  IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum RegisterableUserRole {
  MANAGER = 'MANAGER',
  LAB_ASSISTANT = 'LAB_ASSISTANT',
  MEMBER = 'MEMBER',
}

export enum ConsumerType {
  RESEARCHER = 'RESEARCHER',
  STUDENT = 'STUDENT',
}

export class CreateUserDto {
  @ApiProperty({
    example: 'Faruk Ahmed Sifat',
    description: 'Full name of the person using the lab.',
  })
  @IsString({ message: 'Name must be a valid string.' })
  @IsNotEmpty({ message: 'Name should not be empty.' })
  @MaxLength(100, { message: 'Name cannot exceed 100 characters.' })
  name: string;

  @ApiProperty({
    example: 'faruk@example.com',
    description: 'Unique email used to sign in.',
  })
  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @IsNotEmpty({ message: 'Email should not be empty.' })
  @MaxLength(150, { message: 'Email cannot exceed 150 characters.' })
  email: string;

  @ApiProperty({
    example: 'LabUser1!',
    description:
      'At least 6 characters, including uppercase, lowercase, and a number or symbol.',
  })
  @IsString({ message: 'Password must be a valid string.' })
  @IsNotEmpty({ message: 'Password should not be empty.' })
  @MinLength(6, { message: 'Password must be at least 6 characters long.' })
  @MaxLength(64, { message: 'Password cannot exceed 64 characters.' })
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*(?:\d|[^a-zA-Z0-9])).+$/, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, and one number or special character.',
  })
  password: string;

  @ApiProperty({
    enum: RegisterableUserRole,
    example: 'MEMBER',
    description: 'Available roles are MEMBER, MANAGER, and LAB_ASSISTANT.',
  })
  @IsEnum(RegisterableUserRole, {
    message:
      'Role must be one of the following: MEMBER, MANAGER, LAB_ASSISTANT.',
  })
  @IsNotEmpty({ message: 'Role must not be empty.' })
  role: RegisterableUserRole;

  @ApiPropertyOptional({
    enum: ConsumerType,
    example: ConsumerType.STUDENT,
    description: 'Required for MEMBER accounts. Choose STUDENT or RESEARCHER.',
  })
  @ValidateIf(
    (user: CreateUserDto) => user.role === RegisterableUserRole.MEMBER,
  )
  @IsEnum(ConsumerType, {
    message: 'Member type must be STUDENT or RESEARCHER for MEMBER accounts.',
  })
  consumerType?: ConsumerType;

  @ApiPropertyOptional({
    example: '2000-05-15',
    description:
      'Required for MEMBER accounts. People under 18 need guardian consent.',
  })
  @ValidateIf(
    (user: CreateUserDto) => user.role === RegisterableUserRole.MEMBER,
  )
  @IsDateString({}, { message: 'Date of birth must be a valid ISO date.' })
  dateOfBirth?: string;

  @ApiPropertyOptional({
    example: true,
    description: 'Required for members under 18.',
  })
  @IsOptional()
  @IsBoolean()
  guardianConsent?: boolean;

  @ApiPropertyOptional({ example: 'Guardian Name' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  guardianName?: string;

  @ApiPropertyOptional({ example: 'guardian@example.com' })
  @IsOptional()
  @IsEmail()
  @MaxLength(150)
  guardianEmail?: string;

  @ApiProperty({
    description: 'Define whether user is active',
    example: true,
    required: false,
    default: true,
  })
  @IsOptional()
  @IsBoolean({ message: 'isActive must be a boolean value.' })
  isActive?: boolean = true;
}
