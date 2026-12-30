import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import { AdjustContainerStockDto, ChangeContainerStockDto } from './dto/change-container-stock.dto.js';
import { ReceiveContainerDto } from './dto/receive-container.dto.js';
import { InventoryService } from './inventory.service.js';

@ApiTags('inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Post('containers')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  @ApiOperation({ summary: 'Receive a physical chemical container into stock' })
  receive(@Body() dto: ReceiveContainerDto, @Req() req: { user: AuthUser }) {
    return this.inventory.receive(dto, req.user);
  }

  @Get('containers')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  list(@Query('chemicalId') chemicalId?: string) {
    return this.inventory.list(chemicalId);
  }

  @Get('availability')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  availability() { return this.inventory.availability(); }

  @Get('qr/:code')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  @ApiOperation({ summary: 'Load container details after an authenticated QR scan' })
  getByQr(@Param('code') code: string) {
    return this.inventory.getByQr(code);
  }

  @Get('containers/:id/history')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  history(@Param('id') id: string) {
    return this.inventory.history(id);
  }

  @Post('containers/:id/move')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  move(@Param('id') id: string, @Body() dto: ChangeContainerStockDto, @Req() req: { user: AuthUser }) {
    return this.inventory.move(id, dto, req.user);
  }

  @Post('containers/:id/issue')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  issue(@Param('id') id: string, @Body() dto: ChangeContainerStockDto, @Req() req: { user: AuthUser }) {
    return this.inventory.issue(id, dto, req.user);
  }

  @Post('containers/:id/return')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  returnStock(@Param('id') id: string, @Body() dto: ChangeContainerStockDto, @Req() req: { user: AuthUser }) {
    return this.inventory.returnStock(id, dto, req.user);
  }

  @Post('containers/:id/waste')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  waste(@Param('id') id: string, @Body() dto: ChangeContainerStockDto, @Req() req: { user: AuthUser }) {
    return this.inventory.waste(id, dto, req.user);
  }

  @Post('containers/:id/adjust')
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  adjust(@Param('id') id: string, @Body() dto: AdjustContainerStockDto, @Req() req: { user: AuthUser }) {
    return this.inventory.adjust(id, dto, req.user);
  }
}
