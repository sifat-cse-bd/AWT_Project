import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ChemicalsService } from './chemicals.service.js';
import { AddChemicalHazardTagsDto } from './dtos/add-chemical-hazard-tags.dto.js';
import { CreateChemicalDto } from './dtos/create-chemical.dto.js';
import { UpdateChemicalDto } from './dtos/update-chemical.dto.js';
import { ResponseDto } from './dtos/response.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ChemicalEntity } from './entities/chemical.entity.js';
import { PaginationDto } from './dtos/pagination.dto.js';
import type { AuthUser } from '../auth/auth-user.js';

@ApiTags('chemicals')
@Controller('chemicals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
export class ChemicalsController {
  constructor(private readonly chemicalsService: ChemicalsService) {}

  @Post('create')
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  @ApiOperation({
    summary: 'Register a chemical with its CAS number and hazard tags',
  })
  async createChemical(@Body() dto: CreateChemicalDto, @Req() req: { user: AuthUser }): Promise<ChemicalEntity> {
    return this.chemicalsService.create(dto, req.user);
  }

  @Get('hazard-tags')
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  @ApiOperation({
    summary: 'List hazard tags available for chemical registration',
  })
  async findHazardTags() {
    return this.chemicalsService.findHazardTags();
  }

  @Get('list')
  @Roles(
    'ADMIN',
    RegisterableUserRole.MANAGER,
    RegisterableUserRole.MEMBER,
    RegisterableUserRole.LAB_ASSISTANT,
  )
  @ApiOperation({ summary: 'List registered chemicals' })
  async getChemicalsList(@Query() pagination: PaginationDto): Promise<ChemicalEntity[]> {
    return this.chemicalsService.getChemicalsList(pagination);
  }

  @Get('search')
  @Roles(
    'ADMIN',
    RegisterableUserRole.MANAGER,
    RegisterableUserRole.MEMBER,
    RegisterableUserRole.LAB_ASSISTANT,
  )
  @ApiOperation({ summary: 'Search chemicals by name or synonym' })
  @ApiQuery({
    name: 'name',
    type: String,
    description: 'Full or partial name or synonym, ignoring case.',
    example: 'muriatic',
  })
  searchChemicals(@Query('name') name: string | undefined): Promise<ChemicalEntity[]> {
    return this.chemicalsService.searchChemicals(name);
  }

  @Get('get/:id')
  @Roles(
    'ADMIN',
    RegisterableUserRole.MANAGER,
    RegisterableUserRole.LAB_ASSISTANT,
  )
  @ApiOperation({ summary: 'Get a registered chemical and its hazard tags' })
  async getChemicalById(
    @Param('id') id: string,
  ): Promise<ChemicalEntity> {
    return this.chemicalsService.findOne(id);
  }

  @Post(':id/hazard-tags')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  @ApiOperation({
    summary: 'Add hazard classes to a chemical and require SDS reverification',
  })
  async addHazardTags(
    @Param('id') id: string,
    @Body() dto: AddChemicalHazardTagsDto,
    @Req() req: { user: AuthUser },
  ) {
    return this.chemicalsService.addHazardTags(id, dto, req.user);
  }

  @Patch('update/:id')
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  @ApiOperation({ summary: 'Update a registered chemical' })
  async updateChemical(
    @Param('id') id: string,
    @Body() dto: UpdateChemicalDto,
    @Req() req: { user: AuthUser },
  ): Promise<ChemicalEntity> {
    return this.chemicalsService.updateChemical(id, dto, req.user);
  }

  @Delete('delete/:id')
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  @ApiOperation({ summary: 'Soft-delete a registered chemical' })
  async deleteChemical(
    @Param('id') id: string,
    @Req() req: { user: AuthUser },
  ): Promise<ResponseDto> {
    return this.chemicalsService.softDeleteChemical(id, req.user);
  }
}
