import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateStorageItemDto } from './dto/create-storage-item.dto.js';
import { MoveStorageItemDto } from './dto/move-storage-item.dto.js';
import { InventoryService } from './inventory.service.js';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';

@ApiTags('storage-items')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('storage-items')
export class StorageItemsController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post()
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  @ApiOperation({
    summary: 'Add a chemical to storage after compatibility checks',
  })
  add(@Body() dto: CreateStorageItemDto) {
    return this.inventoryService.add(dto);
  }

  @Patch(':id')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  @ApiOperation({
    summary: 'Move a stored chemical after compatibility checks',
  })
  move(@Param('id') id: string, @Body() dto: MoveStorageItemDto) {
    return this.inventoryService.move(id, dto);
  }

  @Get()
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  @ApiOperation({ summary: 'List chemical storage assignments' })
  list() {
    return this.inventoryService.list();
  }
}
