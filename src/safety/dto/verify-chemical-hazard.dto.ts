import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class VerifyChemicalHazardDto {
  @IsBoolean()
  verified: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
