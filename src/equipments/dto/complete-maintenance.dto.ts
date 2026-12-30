import { IsBoolean } from 'class-validator';

export class CompleteMaintenanceDto {
  @IsBoolean()
  damaged: boolean;
}
