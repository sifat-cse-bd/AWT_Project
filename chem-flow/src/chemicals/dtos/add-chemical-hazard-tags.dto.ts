import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsEnum } from 'class-validator';
import { HazardTagCode } from '../../safety/enums/compatibility.enum.js';

export class AddChemicalHazardTagsDto {
  @ApiProperty({
    enum: HazardTagCode,
    isArray: true,
    example: [HazardTagCode.CYANIDE, HazardTagCode.TOXIC],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(HazardTagCode, { each: true })
  hazardTagCodes: HazardTagCode[];
}
