import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export enum VerificationDecision {
  VERIFIED = 'VERIFIED',
  REJECTED = 'REJECTED',
}

export class ReviewMemberDto {
  @ApiProperty({ enum: VerificationDecision })
  @IsEnum(VerificationDecision)
  decision: VerificationDecision;

  @ApiPropertyOptional({
    example: 'The submitted document is expired.',
    description: 'Required when decision is REJECTED.',
  })
  @ValidateIf(
    (review: ReviewMemberDto) =>
      review.decision === VerificationDecision.REJECTED,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason?: string;
}
