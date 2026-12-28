import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ChemicalsService } from './chemicals.service.js';
import { AddChemicalHazardTagsDto } from './dtos/add-chemical-hazard-tags.dto.js';
import { CreateChemicalDto } from './dtos/create-chemical.dto.js';
import { UpdateChemicalDto } from './dtos/update-chemical.dto.js';
import { ResponseDto } from './dtos/response.dto.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Chemical } from './entities/chemical.entity.js';
import { PaginationDto } from './dtos/pagination.dto.js';

@ApiTags('chemicals')
@Controller('chemicals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
export class ChemicalsController {
  constructor(private readonly chemicalsService: ChemicalsService) {}

  @Post('create')
  @Roles(RegisterableUserRole.MANAGER)
  @ApiOperation({
    summary: 'Register a chemical with its CAS number and hazard tags',
  })
  async createChemical(@Body() dto: CreateChemicalDto): Promise<Chemical> {
    return this.chemicalsService.create(dto);
  }

  @Get('hazard-tags')
  @Roles(
    RegisterableUserRole.MANAGER,
    RegisterableUserRole.STUDENT,
    RegisterableUserRole.LAB_ASSISTANT,
  )
  @ApiOperation({
    summary: 'List hazard tags available for chemical registration',
  })
  async findHazardTags() {
    return this.chemicalsService.findHazardTags();
  }

  @Get('list')
  @Roles(
    RegisterableUserRole.MANAGER,
    RegisterableUserRole.STUDENT,
    RegisterableUserRole.LAB_ASSISTANT,
  )
  @ApiOperation({ summary: 'List registered chemicals' })
  async getChemicalsList(@Query() pagination: PaginationDto): Promise<Chemical[]> {
    return this.chemicalsService.getChemicalsList(pagination);
  }

  @Get('get/:id')
  @Roles(
    RegisterableUserRole.MANAGER,
    RegisterableUserRole.STUDENT,
    RegisterableUserRole.LAB_ASSISTANT,
  )
  @ApiOperation({ summary: 'Get a registered chemical and its hazard tags' })
  async getChemicalById(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<Chemical> {
    return this.chemicalsService.findOne(id as unknown as string);
  }

  @Post(':id/hazard-tags')
  @Roles(RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  @ApiOperation({
    summary: 'Add hazard classes to a chemical and require SDS reverification',
  })
  async addHazardTags(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AddChemicalHazardTagsDto,
  ) {
    return this.chemicalsService.addHazardTags(id as unknown as string, dto);
  }

  @Patch('update/:id')
  @Roles(RegisterableUserRole.MANAGER)
  @ApiOperation({ summary: 'Update a registered chemical' })
  async updateChemical(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateChemicalDto,
  ): Promise<Chemical> {
    return this.chemicalsService.updateChemical(id, dto);
  }

  @Delete('delete/:id')
  @Roles(RegisterableUserRole.MANAGER)
  @ApiOperation({ summary: 'Soft-delete a registered chemical' })
  async deleteChemical(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ResponseDto> {
    return this.chemicalsService.softDeleteChemical(id);
  }
}