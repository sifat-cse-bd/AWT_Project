import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class VerificationDocumentUploadDto {
  @ApiProperty({
    example: 'ACADEMIC_ID',
    description:
      'ACADEMIC_ID for students; researcher document values are configured by the administrator.',
  })
  @IsString()
  @MaxLength(80)
  documentType: string;

  @ApiPropertyOptional({ example: '2027-12-31' })
  @IsOptional()
  @IsDateString()
  validUntil?: string;
}
