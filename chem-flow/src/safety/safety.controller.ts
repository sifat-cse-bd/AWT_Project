import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CompatibilityEngineService } from './compatibility-engine.service.js';
import { SafetyAssistantService } from './safety-assistant.service.js';
import { AssistantQueryDto } from './dto/assistant-query.dto.js';
import { CheckPairDto } from './dto/check-pair.dto.js';
import { CheckStorageDto } from './dto/check-storage.dto.js';

@ApiTags('safety')
@Controller('safety')
export class SafetyController {
  constructor(
    private readonly compatibilityEngine: CompatibilityEngineService,
    private readonly safetyAssistant: SafetyAssistantService,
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
}
