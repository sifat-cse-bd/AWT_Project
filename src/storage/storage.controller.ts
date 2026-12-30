import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CreateStorageDto } from './dtos/create-storage.dto.js';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { StorageService } from './storage.service.js';
import { LightCondition, StorageType } from './enum/storage.enum.js';
import { ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import type { AuthUser } from '../auth/auth-user.js';
import { Req } from '@nestjs/common';


@ApiTags('storage')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) { }
  @Post()
  @Roles('ADMIN', RegisterableUserRole.MANAGER)
  @ApiOperation({
    summary: 'Create a new storage',
    description: `
Creates a new storage in the inventory.

Allowed type values:
${Object.values(StorageType).join(', ')}

Allowed lightCondition values:
${Object.values(LightCondition).join(', ')}
    `,
  })
  async createStorage(@Body() storageDto: CreateStorageDto, @Req() req: { user: AuthUser }) {
    return await this.storageService.createStorage(storageDto, req.user);
  }

  @Get('qr/:code')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  @ApiOperation({ summary: 'Load storage contents after an authenticated location QR scan' })
  getByQr(@Param('code') code: string) {
    return this.storageService.getByQr(code);
  }

  @Get('cabinet')
    @ApiOperation({
        summary: 'Get all cabinets',
        description: 'Retrieves all storage records of type CABINET.',
    })
    @ApiResponse({ status: 200, description: 'Cabinets fetched successfully.' })
    getAllCabinet() {
        return this.storageService.getAllCabinet(StorageType.CABINET);
    }


    @Get('open-rack')
    @ApiOperation({
        summary: 'Get all open racks',
        description: 'Retrieves all storage records of type OPEN_RACK.',
    })
    @ApiResponse({ status: 200, description: 'Open racks fetched successfully.' })
    getOpenRack() {
        return this.storageService.getOpenRack(StorageType.OPEN_RACK);
    }

    //fridge location route
    @Get('fridge')
    @ApiOperation({
        summary: 'Get all fridges',
        description: 'Retrieves all storage records of type FRIDGE.',
    })
    @ApiResponse({ status: 200, description: 'Fridges fetched successfully.' })
    getAllFridge() {
        return this.storageService.getAllFridge(StorageType.FRIDGE);
    }


    @Get('explosion-fridge')
    @ApiOperation({
        summary: 'Get all explosion-proof fridges',
        description: 'Retrieves all storage records of type EXPLOSION_FRIDGE.',
    })
    @ApiResponse({ status: 200, description: 'Explosion-proof fridges fetched successfully.' })
    getAllExplosionFridge() {
        return this.storageService.getAllExplosionFridge(StorageType.EXPLOSION_FRIDGE);
    }


    @Get('freezer')
    @ApiOperation({
        summary: 'Get all freezers',
        description: 'Retrieves all storage records of type FREEZER.',
    })
    @ApiResponse({ status: 200, description: 'Freezers fetched successfully.' })
    getAllFreezer() {
        return this.storageService.getAllFreezer(StorageType.FREEZER);
    }


    @Get('desiccator')
    @ApiOperation({
        summary: 'Get all desiccators',
        description: 'Retrieves all storage records of type DESICCATOR.',
    })
    @ApiResponse({ status: 200, description: 'Desiccators fetched successfully.' })
    getAllDesiccator() {
        return this.storageService.getAllDesiccator(StorageType.DESICCATOR);
    }


    @Get('fume-hood')
    @ApiOperation({
        summary: 'Get all fume hoods',
        description: 'Retrieves all storage records of type FUME_HOOD.',
    })
    @ApiResponse({ status: 200, description: 'Fume hoods fetched successfully.' })
    getAllFumeHood() {
        return this.storageService.getAllFumeHood(StorageType.FUME_HOOD);
    }


    @Get('gas-rack')
    @ApiOperation({
        summary: 'Get all gas racks',
        description: 'Retrieves all storage records of type GAS_RACK.',
    })
    @ApiResponse({ status: 200, description: 'Gas racks fetched successfully.' })
    getAllGasRack() {
        return this.storageService.getAllGasRack(StorageType.GAS_RACK);
    }
}

