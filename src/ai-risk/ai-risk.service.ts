import { ForbiddenException, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../auth/auth-user.js';
import { Booking } from '../bookings/entities/booking.entity.js';
import { AI_RISK_PROVIDER, type AiRiskProvider, type RiskAssessmentInput, type RiskSuggestion } from './ai-risk.types.js';
import { RiskAssessment } from './entities/risk-assessment.entity.js';

@Injectable()
export class AiRiskService {
  private readonly requestTimes = new Map<string, number[]>();

  constructor(
    @Inject(AI_RISK_PROVIDER) private readonly provider: AiRiskProvider,
    @InjectRepository(RiskAssessment) private readonly assessments: Repository<RiskAssessment>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
  ) {}

  async assess(dto: RiskAssessmentInput & { bookingId?: number }, actor: AuthUser) {
    this.enforceRateLimit(actor.userId);
    if (dto.bookingId !== undefined) {
      const booking = await this.bookings.findOne({
        where: { bookingId: dto.bookingId },
        relations: { group: { memberships: { user: true }, createdBy: true } },
      });
      const isManager = actor.role === 'ADMIN' || actor.role === 'MANAGER';
      const isMember = booking && (booking.group.createdBy?.userId === actor.userId ||
        booking.group.memberships?.some((membership) => membership.user?.userId === actor.userId));
      if (!booking || (!isManager && !isMember)) throw new ForbiddenException('This booking is not available to your account.');
    }

    let suggestion: RiskSuggestion;
    try {
      suggestion = await this.provider.assess(dto);
    } catch {
      suggestion = {
        riskLevel: 'UNKNOWN', reasons: ['AI service was unavailable; obtain a qualified manual review.'],
        precautions: [], missingInformation: ['AI service response'],
      };
    }
    const saved = await this.assessments.save(this.assessments.create({
      userId: actor.userId, bookingId: dto.bookingId ?? null,
      input: dto as unknown as Record<string, unknown>, ...suggestion, provider: 'Gemini',
    }));
    return { label: 'AI-generated advisory only', assessment: saved };
  }

  private enforceRateLimit(userId: string) {
    const now = Date.now();
    const active = (this.requestTimes.get(userId) ?? []).filter((timestamp) => now - timestamp < 60_000);
    if (active.length >= 10) throw new HttpException('AI risk request limit reached; try again in one minute.', HttpStatus.TOO_MANY_REQUESTS);
    active.push(now);
    this.requestTimes.set(userId, active);
  }
}
