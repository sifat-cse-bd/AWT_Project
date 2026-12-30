import { BadRequestException, Controller, Delete, Get, Param, Patch, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import { Req } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { CatalogMediaService } from './catalog-media.service.js';

@ApiTags('catalog-images')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('catalog-images')
export class CatalogMediaController {
  constructor(private readonly media: CatalogMediaService) {}

  @Get(':kind/:id')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT, RegisterableUserRole.MEMBER)
  list(@Param('kind') kind: 'chemical' | 'equipment', @Param('id') id: string) {
    return this.media.list(this.assertKind(kind), kind === 'equipment' ? Number(id) : id);
  }

  @Post(':kind/:id')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiOperation({ summary: 'Upload a JPG, PNG, or WebP item image (maximum five per item)' })
  upload(@Param('kind') kind: 'chemical' | 'equipment', @Param('id') id: string,
    @UploadedFile() file: { buffer: Buffer; size: number; originalname: string } | undefined,
    @Req() req: { user: AuthUser }) {
    return this.media.upload(this.assertKind(kind), kind === 'equipment' ? Number(id) : id, file, req.user);
  }

  @Patch(':id/cover')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  setCover(@Param('id') id: string, @Req() req: { user: AuthUser }) { return this.media.setCover(id, req.user); }

  @Delete(':id')
  @Roles('ADMIN', RegisterableUserRole.MANAGER, RegisterableUserRole.LAB_ASSISTANT)
  remove(@Param('id') id: string, @Req() req: { user: AuthUser }) { return this.media.remove(id, req.user); }

  private assertKind(kind: string): 'chemical' | 'equipment' {
    if (kind !== 'chemical' && kind !== 'equipment') throw new BadRequestException('Unknown catalog item type.');
    return kind;
  }
}
