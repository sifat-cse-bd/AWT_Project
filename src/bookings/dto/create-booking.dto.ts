import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsBoolean, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

class BookingChemicalRequestDto {
  @IsString() @IsNotEmpty() @MaxLength(50) chemicalId: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 3 }) @Min(0.001) quantity: number;
  @IsString() @IsNotEmpty() @MaxLength(16) unit: string;
}

class BookingEquipmentRequestDto {
  @Type(() => Number) @IsInt() @Min(1) equipmentId: number;
  @Type(() => Number) @IsInt() @Min(1) quantity: number;
}

export class CreateBookingDto {
  @ApiProperty({
    example: 'Organic chemistry lab session',
    maxLength: 500,
    description: 'Title of the group booking request.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string;

  @ApiProperty({
    example: 'Organic Chemistry Group',
    maxLength: 255,
    description: 'Unique name of the existing group requesting the booking. Only a group member may submit it.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  groupName: string;

  @ApiProperty({ example: 'Test reaction safety and product yield.' })
  @IsString() @IsNotEmpty() @MaxLength(5000)
  purpose: string;

  @ApiProperty({ example: 'Add reagent A to solvent under stirring.' })
  @IsString() @IsNotEmpty() @MaxLength(10000)
  procedure: string;

  @ApiProperty({ required: false })
  @IsOptional() @Type(() => Number) @IsNumber() temperatureC?: number;

  @ApiProperty({ required: false })
  @IsOptional() @Type(() => Number) @IsNumber() pressureKpa?: number;

  @ApiProperty({ required: false })
  @IsOptional() @IsInt() @Min(1) slotId?: number;

  @ApiProperty({ example: '+8801XXXXXXXXX' })
  @IsString() @IsNotEmpty() @MaxLength(40)
  emergencyContact: string;

  @ApiProperty({ example: ['MBR-001'], description: 'Every participant must be an active, verified member.' })
  @IsArray() @IsString({ each: true }) teamMemberIds: string[];

  @ApiProperty({ example: true })
  @IsBoolean() agreementAccepted: boolean;

  @ApiProperty({ type: [BookingChemicalRequestDto], required: false })
  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => BookingChemicalRequestDto)
  chemicals?: BookingChemicalRequestDto[];

  @ApiProperty({ type: [BookingEquipmentRequestDto], required: false })
  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => BookingEquipmentRequestDto)
  equipment?: BookingEquipmentRequestDto[];
}
