import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AssistantQueryDto {
  @ApiProperty({ example: 'Can I put nitric acid in the oxidizer cabinet?' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  query: string;
}
