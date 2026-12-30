import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import { AssessRiskDto } from './dto/assess-risk.dto.js';
import { AiRiskService } from './ai-risk.service.js';

@ApiTags('ai-risk')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ai-risk')
export class AiRiskController {
  constructor(private readonly aiRisk: AiRiskService) {}

  @Post('assess')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  @ApiOperation({ summary: 'Get an AI-generated advisory experiment risk suggestion' })
  assess(@Body() dto: AssessRiskDto, @Req() req: { user: AuthUser }) {
    return this.aiRisk.assess(dto, req.user);
  }
}
