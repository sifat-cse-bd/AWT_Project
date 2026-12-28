import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateStorageItemDto } from './dto/create-storage-item.dto.js';
import { MoveStorageItemDto } from './dto/move-storage-item.dto.js';
import { InventoryService } from './inventory.service.js';

@ApiTags('storage-items')
@Controller('storage-items')
export class StorageItemsController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post()
  @ApiOperation({
    summary: 'Add a chemical to storage after compatibility checks',
  })
  add(@Body() dto: CreateStorageItemDto) {
    return this.inventoryService.add(dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Move a stored chemical after compatibility checks',
  })
  move(@Param('id') id: string, @Body() dto: MoveStorageItemDto) {
    return this.inventoryService.move(id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List chemical storage assignments' })
  list() {
    return this.inventoryService.list();
  }
}
