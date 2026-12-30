import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import type { AuthUser } from '../auth/auth-user.js';
import { FILE_STORAGE } from '../file-storage/file-storage.interface.js';
import type { FileStorage } from '../file-storage/file-storage.interface.js';
import {
  ConsumerType,
  RegisterableUserRole,
} from '../users/dto/create-user.dto.js';
import {
  MemberProfile,
  VerificationStatus,
} from '../users/entities/member-profile.entity.js';
import { User } from '../users/entities/user.entity.js';
import { VerificationDocument } from '../users/entities/verification-document.entity.js';
import { validateMemberProfileDetails } from '../users/member-profile-details.js';
import {
  ReviewMemberDto,
  VerificationDecision,
} from './dto/review-member.dto.js';
import { VerificationDocumentUploadDto } from './dto/verification-document-upload.dto.js';
import { UpdateMemberProfileDto } from './dto/update-member-profile.dto.js';
import { UploadedVerificationFile } from './uploaded-verification-file.js';

const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
const SIGNED_URL_SECONDS = 300;

interface DocumentFileType {
  mimeType: string;
  extension: string;
}

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(MemberProfile)
    private readonly profilesRepository: Repository<MemberProfile>,
    @InjectRepository(VerificationDocument)
    private readonly documentsRepository: Repository<VerificationDocument>,
    private readonly dataSource: DataSource,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
    @Inject(FILE_STORAGE)
    private readonly fileStorage: FileStorage,
  ) {}

  async getMyStatus(userId: string) {
    const profile = await this.profilesRepository.findOne({
      where: { user: { userId } },
      relations: { user: true },
    });
    if (!profile) throw new NotFoundException('Member profile was not found.');

    const documents = await this.documentsRepository.find({
      where: { user: { userId } },
      order: { createdAt: 'DESC' },
    });
    return {
      userId,
      consumerType: profile.user.consumerType,
      verificationStatus: profile.verificationStatus,
      rejectionReason: profile.rejectionReason,
      documents: documents.map((document) => this.documentSummary(document)),
    };
  }

  async updateMyProfile(userId: string, dto: UpdateMemberProfileDto) {
    const user = await this.usersRepository.findOne({
      where: { userId, isActive: true },
      relations: { memberProfile: true },
    });
    if (!user || user.role !== RegisterableUserRole.MEMBER) {
      throw new ForbiddenException(
        'Only active members can update this profile.',
      );
    }
    if (!user.memberProfile) {
      throw new NotFoundException('Member profile was not found.');
    }

    const profile = user.memberProfile;
    const details = validateMemberProfileDetails(dto);
    const changed =
      profile.dateOfBirth !== details.dateOfBirth ||
      profile.guardianName !== details.guardianName ||
      profile.guardianEmail !== details.guardianEmail ||
      (profile.guardianConsentAt !== null) !==
        (details.guardianConsentAt !== null);
    if (!changed) {
      return {
        message: 'Member profile is up to date.',
        verificationStatus: profile.verificationStatus,
      };
    }

    profile.dateOfBirth = details.dateOfBirth;
    profile.guardianName = details.guardianName;
    profile.guardianEmail = details.guardianEmail;
    profile.guardianConsentAt = details.guardianConsentAt;
    profile.verificationStatus = VerificationStatus.UNVERIFIED;
    profile.rejectionReason = null;

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(MemberProfile).save(profile);
      await this.auditService.logAction(
        manager,
        'UPDATE_MEMBER_PROFILE',
        userId,
        userId,
        { memberDetailsChanged: true },
        { updatedAt: new Date() },
      );
    });

    return {
      message: 'Member profile updated. Submit documents for verification.',
      verificationStatus: profile.verificationStatus,
    };
  }

  async uploadDocument(
    userId: string,
    file: UploadedVerificationFile | undefined,
    dto: VerificationDocumentUploadDto,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Attach a document file to upload.');
    }
    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      throw new BadRequestException('Documents must be 10 MB or smaller.');
    }

    const user = await this.usersRepository.findOne({
      where: { userId, isActive: true },
      relations: { memberProfile: true },
    });
    if (!user || user.role !== RegisterableUserRole.MEMBER) {
      throw new ForbiddenException('Only active members can submit documents.');
    }
    if (!user.memberProfile) {
      throw new NotFoundException('Member profile was not found.');
    }
    const memberProfile = user.memberProfile;

    const acceptedTypes = this.getAcceptedDocumentTypes(user.consumerType);
    if (!acceptedTypes.includes(dto.documentType)) {
      throw new BadRequestException(
        `Document type must be one of: ${acceptedTypes.join(', ')}.`,
      );
    }

    if (user.consumerType === ConsumerType.STUDENT) {
      if (!dto.validUntil || !this.isDateOnly(dto.validUntil)) {
        throw new BadRequestException(
          'A student academic ID must include its validity date.',
        );
      }
      if (dto.validUntil < new Date().toISOString().slice(0, 10)) {
        throw new BadRequestException('The academic ID must not be expired.');
      }
    }

    const fileType = this.detectFileType(file.buffer);
    if (!fileType) {
      throw new BadRequestException('Upload a PDF, PNG, or JPEG document.');
    }

    const storageKey = `verification/${randomUUID()}.${fileType.extension}`;
    const originalFileName = this.cleanFileName(file.originalname);
    await this.fileStorage.savePrivateObject(
      storageKey,
      file.buffer,
      fileType.mimeType,
    );

    try {
      const savedDocument = await this.dataSource.transaction(
        async (manager) => {
          const document = manager.getRepository(VerificationDocument).create({
            user,
            documentType: dto.documentType,
            storageKey,
            originalFileName,
            mimeType: fileType.mimeType,
            sizeBytes: file.size,
            validUntil: dto.validUntil ?? null,
          });
          const saved = await manager
            .getRepository(VerificationDocument)
            .save(document);

          memberProfile.verificationStatus = VerificationStatus.PENDING;
          memberProfile.rejectionReason = null;
          await manager.getRepository(MemberProfile).save(memberProfile);
          await this.auditService.logAction(
            manager,
            'SUBMIT_VERIFICATION_DOCUMENT',
            userId,
            userId,
            { documentType: dto.documentType },
            { updatedAt: new Date() },
          );
          return saved;
        },
      );

      return {
        message: 'Verification document submitted for staff review.',
        document: this.documentSummary(savedDocument),
        verificationStatus: VerificationStatus.PENDING,
      };
    } catch (databaseError) {
      try {
        await this.fileStorage.deleteObject(storageKey);
      } catch (cleanupError) {
        this.logger.error(
          'Could not remove an uploaded document after its database transaction failed.',
          [
            databaseError instanceof Error
              ? databaseError.stack
              : String(databaseError),
            cleanupError instanceof Error
              ? cleanupError.stack
              : String(cleanupError),
          ].join('\n'),
        );
        throw new InternalServerErrorException(
          'Document upload failed and temporary-file cleanup also failed.',
        );
      }
      throw databaseError;
    }
  }

  async getReviewQueue(actor: AuthUser) {
    this.assertCanReview(actor);

    const profiles = await this.profilesRepository.find({
      where: { verificationStatus: VerificationStatus.PENDING },
      relations: { user: true },
      order: { updatedAt: 'ASC' },
    });

    return Promise.all(
      profiles.map(async (profile) => {
        const documents = await this.documentsRepository.find({
          where: { user: { userId: profile.user.userId } },
          order: { createdAt: 'ASC' },
        });
        return {
          userId: profile.user.userId,
          name: profile.user.name,
          email: profile.user.email,
          consumerType: profile.user.consumerType,
          verificationStatus: profile.verificationStatus,
          submittedAt: profile.updatedAt,
          documents: documents.map((document) =>
            this.documentSummary(document),
          ),
        };
      }),
    );
  }

  async getDocumentDownloadUrl(documentId: string, actor: AuthUser) {
    this.assertCanReview(actor);

    const document = await this.documentsRepository.findOne({
      where: { id: documentId },
    });
    if (!document)
      throw new NotFoundException('Verification document not found.');

    return {
      url: await this.fileStorage.createDownloadUrl(document.storageKey),
      expiresInSeconds: SIGNED_URL_SECONDS,
    };
  }

  async reviewMember(userId: string, dto: ReviewMemberDto, actor: AuthUser) {
    this.assertCanReview(actor);

    const profile = await this.profilesRepository.findOne({
      where: { user: { userId } },
      relations: { user: true },
    });
    if (!profile || profile.user.role !== RegisterableUserRole.MEMBER) {
      throw new NotFoundException('Member profile was not found.');
    }
    if (profile.verificationStatus !== VerificationStatus.PENDING) {
      throw new ConflictException('Only pending submissions can be reviewed.');
    }

    const documents = await this.documentsRepository.find({
      where: { user: { userId } },
      order: { createdAt: 'DESC' },
    });
    if (documents.length === 0) {
      throw new ConflictException('The member has not submitted a document.');
    }

    if (
      dto.decision === VerificationDecision.VERIFIED &&
      profile.user.consumerType === ConsumerType.STUDENT &&
      !documents.some(
        (document) =>
          document.validUntil !== null &&
          document.validUntil >= new Date().toISOString().slice(0, 10),
      )
    ) {
      throw new ConflictException(
        'A valid academic ID with a future validity date is required.',
      );
    }

    const now = new Date();
    const status =
      dto.decision === VerificationDecision.VERIFIED
        ? VerificationStatus.VERIFIED
        : VerificationStatus.REJECTED;
    const rejectionReason =
      dto.decision === VerificationDecision.REJECTED
        ? dto.reason?.trim()
        : null;
    if (dto.decision === VerificationDecision.REJECTED && !rejectionReason) {
      throw new BadRequestException(
        'A reason is required when rejecting verification.',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      profile.verificationStatus = status;
      profile.rejectionReason = rejectionReason ?? null;
      await manager.getRepository(MemberProfile).save(profile);

      for (const document of documents) {
        document.reviewedBy = actor.userId;
        document.reviewedAt = now;
        document.reviewReason = profile.rejectionReason;
        await manager.getRepository(VerificationDocument).save(document);
      }

      await this.auditService.logAction(
        manager,
        'REVIEW_MEMBER_VERIFICATION',
        actor.userId,
        userId,
        { decision: dto.decision, reason: profile.rejectionReason },
        { updatedAt: now },
      );
    });

    return {
      message: `Member verification marked ${status}.`,
      userId,
      verificationStatus: status,
      rejectionReason: profile.rejectionReason,
    };
  }

  private assertCanReview(actor: AuthUser): void {
    const isAdmin = actor.accountType === 'ADMIN' && actor.role === 'ADMIN';
    const isAssistant =
      actor.accountType === 'USER' &&
      actor.role === RegisterableUserRole.LAB_ASSISTANT;
    if (!isAdmin && !isAssistant) {
      throw new ForbiddenException(
        'Only ADMIN and LAB_ASSISTANT staff can review member documents.',
      );
    }
  }

  private getAcceptedDocumentTypes(
    consumerType: ConsumerType | null,
  ): string[] {
    if (consumerType === ConsumerType.STUDENT) return ['ACADEMIC_ID'];

    return (
      this.configService.get<string>(
        'RESEARCHER_ACCEPTED_DOCUMENT_TYPES',
        'RESEARCHER_LICENSE,RESEARCHER_EQUIVALENT',
      ) ?? ''
    )
      .split(',')
      .map((type) => type.trim())
      .filter(Boolean);
  }

  private isDateOnly(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }

  private detectFileType(file: Buffer): DocumentFileType | null {
    if (file.length >= 5 && file.subarray(0, 5).toString('ascii') === '%PDF-') {
      return { mimeType: 'application/pdf', extension: 'pdf' };
    }
    if (
      file.length >= 8 &&
      file
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    ) {
      return { mimeType: 'image/png', extension: 'png' };
    }
    if (
      file.length >= 3 &&
      file[0] === 0xff &&
      file[1] === 0xd8 &&
      file[2] === 0xff
    ) {
      return { mimeType: 'image/jpeg', extension: 'jpg' };
    }
    return null;
  }

  private cleanFileName(fileName: string): string {
    const baseName = fileName.split(/[\\/]/).pop() ?? 'document';
    const cleanName = Array.from(baseName)
      .filter((character) => {
        const code = character.charCodeAt(0);
        return code >= 32 && code !== 127;
      })
      .join('')
      .trim();
    return cleanName.slice(0, 255) || 'document';
  }

  private documentSummary(document: VerificationDocument) {
    return {
      id: document.id,
      documentType: document.documentType,
      originalFileName: document.originalFileName,
      mimeType: document.mimeType,
      sizeBytes: document.sizeBytes,
      validUntil: document.validUntil,
      reviewReason: document.reviewReason,
      createdAt: document.createdAt,
    };
  }
}
