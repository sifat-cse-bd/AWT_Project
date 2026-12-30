import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import { CreateEquipmentDto } from './dto/create-equipment.dto.js';
import { UpdateEquipmentDto } from './dto/update-equipment.dto.js';
import { EquipmentsService } from './equipments.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CreateEquipmentUnitDto } from './dto/create-equipment-unit.dto.js';
import { RecordMaintenanceDto } from './dto/record-maintenance.dto.js';
import { CompleteMaintenanceDto } from './dto/complete-maintenance.dto.js';
import { CheckoutEquipmentUnitDto } from './dto/checkout-equipment-unit.dto.js';
import { ReturnEquipmentUnitDto } from './dto/return-equipment-unit.dto.js';

@ApiTags('equipment')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('equipments')
export class EquipmentsController {
  constructor(private readonly equipments: EquipmentsService) {}

  @Post()
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  @ApiOperation({ summary: 'Create equipment inventory' })
  create(@Body() dto: CreateEquipmentDto, @Req() req: { user: AuthUser }) { return this.equipments.create(dto, req.user); }

  @Get()
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  findAll() { return this.equipments.findAll(); }

  @Get('search/:name')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  search(@Param('name') name: string) { return this.equipments.search(name); }

  @Get('qr/:code')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  getUnitByQr(@Param('code') code: string) { return this.equipments.getUnitByQr(code); }

  @Get(':id/units')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  listUnits(@Param('id', ParseIntPipe) id: number) { return this.equipments.listUnits(id); }

  @Post(':id/units')
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  createUnit(@Param('id', ParseIntPipe) id: number, @Body() dto: CreateEquipmentUnitDto, @Req() req: { user: AuthUser }) {
    return this.equipments.createUnit(id, dto, req.user);
  }

  @Post('units/:unitId/maintenance')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  recordMaintenance(@Param('unitId') unitId: string, @Body() dto: RecordMaintenanceDto, @Req() req: { user: AuthUser }) {
    return this.equipments.recordMaintenance(unitId, dto, req.user);
  }

  @Post('units/:unitId/maintenance/complete')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  completeMaintenance(@Param('unitId') unitId: string, @Body() dto: CompleteMaintenanceDto, @Req() req: { user: AuthUser }) {
    return this.equipments.completeMaintenance(unitId, dto.damaged, req.user);
  }

  @Post('units/:unitId/checkout/:bookingId')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  checkoutUnit(@Param('unitId') unitId: string, @Param('bookingId', ParseIntPipe) bookingId: number,
    @Body() dto: CheckoutEquipmentUnitDto, @Req() req: { user: AuthUser }) {
    return this.equipments.checkoutUnit(bookingId, unitId, dto, req.user);
  }

  @Post('usages/:usageId/return')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  returnUnit(@Param('usageId') usageId: string, @Body() dto: ReturnEquipmentUnitDto, @Req() req: { user: AuthUser }) {
    return this.equipments.returnUnit(usageId, dto, req.user);
  }

  @Get('availability/:id/:requestedQty')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  checkAvailability(@Param('id', ParseIntPipe) id: number, @Param('requestedQty', ParseIntPipe) qty: number) {
    return this.equipments.checkAvailability(id, qty);
  }

  @Get(':id')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  findOne(@Param('id', ParseIntPipe) id: number) { return this.equipments.findOne(id); }

  @Patch(':id')
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateEquipmentDto, @Req() req: { user: AuthUser }) { return this.equipments.update(id, dto, req.user); }

  @Delete(':id')
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: { user: AuthUser }) { return this.equipments.remove(id, req.user); }
}
