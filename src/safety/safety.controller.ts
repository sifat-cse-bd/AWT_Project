import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { SafetyAdminService } from './safety-admin.service.js';
import { VerifyChemicalHazardDto } from './dto/verify-chemical-hazard.dto.js';
import { UpsertChemicalPairOverrideDto } from './dto/upsert-chemical-pair-override.dto.js';
import { SafetyWarningPaginationDto } from './dto/safety-warning-pagination.dto.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import { CompatibilityEngineService } from './compatibility-engine.service.js';
import { SafetyAssistantService } from './safety-assistant.service.js';
import { AssistantQueryDto } from './dto/assistant-query.dto.js';
import { CheckPairDto } from './dto/check-pair.dto.js';
import { CheckStorageDto } from './dto/check-storage.dto.js';

@ApiTags('safety')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('safety')
export class SafetyController {
  constructor(
    private readonly compatibilityEngine: CompatibilityEngineService,
    private readonly safetyAssistant: SafetyAssistantService,
    private readonly safetyAdmin: SafetyAdminService,
  ) {}

  @Get('chemicals/lookup')
  @ApiOperation({
    summary:
      'Look up a chemical by registered name, synonym, id, or CAS number',
  })
  lookupChemical(@Query('query') query: string) {
    return this.compatibilityEngine.lookupChemical(query);
  }

  @Post('pair-check')
  @ApiOperation({
    summary:
      'Check two registered chemicals against pair overrides and tag rules',
  })
  checkPair(@Body() dto: CheckPairDto) {
    return this.compatibilityEngine.checkPairCompatibility(
      dto.chemicalAId,
      dto.chemicalBId,
    );
  }

  @Post('storage-check')
  @ApiOperation({
    summary:
      'Check a chemical against cabinet contents and cabinet classification',
  })
  checkStorage(@Body() dto: CheckStorageDto) {
    return this.compatibilityEngine.checkStorageCompatibility(
      dto.chemicalId,
      dto.locationId,
    );
  }

  @Get('safe-storage')
  @ApiOperation({
    summary:
      'Find storage locations without registered compatibility conflicts',
  })
  suggestSafeStorage(@Query('chemicalId') chemicalId: string) {
    return this.compatibilityEngine.suggestSafeStorage(chemicalId);
  }

  @Post('assistant')
  @ApiOperation({
    summary:
      'Answer a natural-language storage question using only the local registry and rule engine',
  })
  answer(@Body() dto: AssistantQueryDto) {
    return this.safetyAssistant.answer(dto.query);
  }

  @Patch('chemicals/:chemicalId/hazard-verification')
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  @ApiOperation({ summary: 'Verify or invalidate a chemical hazard record' })
  verifyHazards(
    @Param('chemicalId') chemicalId: string,
    @Body() dto: VerifyChemicalHazardDto,
    @Req() request: { user: AuthUser },
  ) {
    return this.safetyAdmin.verifyChemicalHazards(chemicalId, dto, request.user);
  }

  @Get('pair-overrides')
  @Roles('ADMIN')
  listPairOverrides() {
    return this.safetyAdmin.listPairOverrides();
  }

  @Post('pair-overrides')
  @Roles('ADMIN')
  upsertPairOverride(
    @Body() dto: UpsertChemicalPairOverrideDto,
    @Req() request: { user: AuthUser },
  ) {
    return this.safetyAdmin.upsertPairOverride(dto, request.user);
  }

  @Delete('pair-overrides/:id')
  @Roles('ADMIN')
  removePairOverride(@Param('id') id: string, @Req() request: { user: AuthUser }) {
    return this.safetyAdmin.removePairOverride(id, request.user);
  }

  @Get('warnings')
  @Roles('ADMIN')
  listWarnings(@Query() pagination: SafetyWarningPaginationDto) {
    return this.safetyAdmin.listWarnings(pagination);
  }
}
