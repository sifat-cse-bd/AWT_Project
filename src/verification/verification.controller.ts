import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import { ReviewMemberDto } from './dto/review-member.dto.js';
import { VerificationDocumentUploadDto } from './dto/verification-document-upload.dto.js';
import { UpdateMemberProfileDto } from './dto/update-member-profile.dto.js';
import { VerificationService } from './verification.service.js';
import type { UploadedVerificationFile } from './uploaded-verification-file.js';

@ApiTags('verification')
@ApiBearerAuth()
@Controller('verification')
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Get('me')
  @Roles(RegisterableUserRole.MEMBER)
  @ApiOperation({
    summary: 'View your verification status and submitted documents',
  })
  getMyStatus(@Req() request: { user: AuthUser }) {
    return this.verificationService.getMyStatus(request.user.userId);
  }

  @Patch('me/profile')
  @Roles(RegisterableUserRole.MEMBER)
  @ApiOperation({ summary: 'Complete or update your member profile' })
  updateMyProfile(
    @Req() request: { user: AuthUser },
    @Body() dto: UpdateMemberProfileDto,
  ) {
    return this.verificationService.updateMyProfile(request.user.userId, dto);
  }

  @Post('documents')
  @Roles(RegisterableUserRole.MEMBER)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'documentType'],
      properties: {
        file: { type: 'string', format: 'binary' },
        documentType: { type: 'string', example: 'ACADEMIC_ID' },
        validUntil: { type: 'string', format: 'date', example: '2027-12-31' },
      },
    },
  })
  @ApiOperation({ summary: 'Submit a private verification document' })
  uploadDocument(
    @Req() request: { user: AuthUser },
    @UploadedFile() file: UploadedVerificationFile | undefined,
    @Body() dto: VerificationDocumentUploadDto,
  ) {
    return this.verificationService.uploadDocument(
      request.user.userId,
      file,
      dto,
    );
  }

  @Get('queue')
  @Roles('ADMIN', RegisterableUserRole.LAB_ASSISTANT)
  @ApiOperation({ summary: 'List members waiting for document review' })
  getReviewQueue(@Req() request: { user: AuthUser }) {
    return this.verificationService.getReviewQueue(request.user);
  }

  @Get('documents/:documentId/download-url')
  @Roles('ADMIN', RegisterableUserRole.LAB_ASSISTANT)
  @ApiOperation({
    summary: 'Create a five-minute signed URL for a private document',
  })
  getDocumentDownloadUrl(
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Req() request: { user: AuthUser },
  ) {
    return this.verificationService.getDocumentDownloadUrl(
      documentId,
      request.user,
    );
  }

  @Patch(':userId/review')
  @Roles('ADMIN', RegisterableUserRole.LAB_ASSISTANT)
  @ApiOperation({
    summary: 'Approve or reject a member verification submission',
  })
  reviewMember(
    @Param('userId') userId: string,
    @Body() dto: ReviewMemberDto,
    @Req() request: { user: AuthUser },
  ) {
    return this.verificationService.reviewMember(userId, dto, request.user);
  }
}
