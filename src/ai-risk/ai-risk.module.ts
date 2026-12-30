import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking } from '../bookings/entities/booking.entity.js';
import { AiRiskController } from './ai-risk.controller.js';
import { AiRiskService } from './ai-risk.service.js';
import { GeminiRiskProvider } from './gemini-risk.provider.js';
import { AI_RISK_PROVIDER } from './ai-risk.types.js';
import { RiskAssessment } from './entities/risk-assessment.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([RiskAssessment, Booking])],
  controllers: [AiRiskController],
  providers: [GeminiRiskProvider, AiRiskService, { provide: AI_RISK_PROVIDER, useExisting: GeminiRiskProvider }],
})
export class AiRiskModule {}
