import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Like, Repository } from 'typeorm';
import { Admin } from '../admin/entities/admin.entity.js';
import type { AuthUser } from '../auth/auth-user.js';
import { CreateUserDto, RegisterableUserRole } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { User } from './entities/user.entity.js';
import { MemberProfile, VerificationStatus } from './entities/member-profile.entity.js';
import { validateMemberProfileDetails } from './member-profile-details.js';
import { UpdateUserSelfDto } from './dto/update-user-self.dto.js';
import { UpdateUserAdminDto } from './dto/update-user-admin.dto.js';
import { AuditService } from '../audit/audit.service.js';
import type { RegisterMemberDto } from '../auth/dtos/register-member.dto.js';

@Injectable()
export class UsersService {
    constructor(
        @InjectRepository(User)
        private readonly usersRepo: Repository<User>,
        @InjectRepository(Admin)
        private readonly adminsRepo: Repository<Admin>,
        private readonly auditService: AuditService,//audit service injection
    ) {}

    private async generateUserId(role: RegisterableUserRole): Promise<string> {
        const prefixes: Record<RegisterableUserRole, string> = {
            MEMBER: 'MBR',
            MANAGER: 'MNG',
            LAB_ASSISTANT: 'LAS',
        };
        const prefix = prefixes[role];
        const users = await this.usersRepo.find({
            where: { userId: Like(`${prefix}-%`) },
            withDeleted: true,
            select: { userId: true },
        });

        let nextNumber = 1;
        for (const user of users) {
            const match = new RegExp(`^${prefix}-(\\d+)$`).exec(user.userId);
            if (match) nextNumber = Math.max(nextNumber, Number(match[1]) + 1);
        }
        return `${prefix}-${String(nextNumber).padStart(3, '0')}`;
    }

    private sanitize(user: User) {
        return {
            userId: user.userId,
            name: user.name,
            email: user.email,
            role: user.role,
            consumerType: user.consumerType,
            isActive: user.isActive,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
            //deletedAt: user.deletedAt,
        };
    }

    private createMemberProfile(
        user: User,
        input: Pick<
            CreateUserDto,
            'dateOfBirth' | 'guardianConsent' | 'guardianName' | 'guardianEmail'
        >,
    ): MemberProfile {
        const details = validateMemberProfileDetails(input);
        const profile = new MemberProfile();
        profile.user = user;
        profile.dateOfBirth = details.dateOfBirth;
        profile.guardianName = details.guardianName;
        profile.guardianEmail = details.guardianEmail;
        profile.guardianConsentAt = details.guardianConsentAt;
        profile.verificationStatus = VerificationStatus.UNVERIFIED;
        profile.rejectionReason = null;
        return profile;
    }

        private sanitizeDeleted(user: User) {
        return {
            userId: user.userId,
            name: user.name,
            email: user.email,
            role: user.role,
            consumerType: user.consumerType,
            isActive: user.isActive,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
            deletedAt: user.deletedAt, 
        };
    }
    //for auth
    async findByUserIdForAuth(userId: string) {
        return this.usersRepo.findOne({
            where: { userId, isActive: true },
            select: {
                id: true,
                userId: true,
                passwordHash: true,
                role: true,
                isActive: true,
            },
        });
    }

    async create(dto: CreateUserDto, actor: AuthUser) {
        if (actor.accountType !== 'ADMIN' || actor.role !== 'ADMIN') {
            throw new ForbiddenException('Only admin can create user accounts');
        }

        const email = dto.email.trim().toLowerCase();
        await this.ensureEmailIsAvailable(email);

        const admin = await this.adminsRepo.findOne({ where: { adminId: actor.userId } });
        if (!admin) throw new UnauthorizedException('Admin account is no longer valid');

        const user = this.usersRepo.create({
            userId: await this.generateUserId(dto.role),
            name: dto.name,
            email,
            passwordHash: await bcrypt.hash(dto.password, 12),
            role: dto.role,
            consumerType: dto.consumerType ?? null,
            isActive: dto.isActive ?? true,
            admin,
        });
        const memberProfile =
            dto.role === RegisterableUserRole.MEMBER
                ? this.createMemberProfile(user, dto)
                : null;
        // Save the user and audit record atomically.
        const savedUser = await this.usersRepo.manager.transaction(async (manager) => {
            const transactionUsersRepo = manager.getRepository(User);
            const saved = await transactionUsersRepo.save(user);
            if (memberProfile) {
                memberProfile.user = saved;
                await manager.getRepository(MemberProfile).save(memberProfile);
            }
            await this.auditService.logAction(
                manager,
                'CREATE_USER',
                actor.userId,
                saved.userId,
                {
                    name: saved.name,
                    email: saved.email,
                    role: saved.role,
                    consumerType: saved.consumerType,
                },
                undefined,
            );
            return saved;
        });
        return { message: 'User created successfully', data: this.sanitize(savedUser) };
    }

    async registerMember(dto: RegisterMemberDto, googleSubject?: string) {
        const email = dto.email.trim().toLowerCase();
        await this.ensureEmailIsAvailable(email);

        const user = this.usersRepo.create({
            userId: await this.generateUserId(RegisterableUserRole.MEMBER),
            name: dto.name,
            email,
            passwordHash: await bcrypt.hash(dto.password, 12),
            role: RegisterableUserRole.MEMBER,
            consumerType: dto.consumerType,
            googleSubject: googleSubject ?? null,
            isActive: true,
        });
        const memberProfile = this.createMemberProfile(user, dto);
        const savedUser = await this.usersRepo.manager.transaction(async (manager) => {
            const usersRepository = manager.getRepository(User);
            const saved = await usersRepository.save(user);
            memberProfile.user = saved;
            await manager.getRepository(MemberProfile).save(memberProfile);
            await this.auditService.logAction(
                manager,
                'REGISTER_MEMBER',
                saved.userId,
                saved.userId,
                { consumerType: saved.consumerType },
                undefined,
            );
            return saved;
        });

        return {
            message: 'Member registered successfully',
            data: this.sanitize(savedUser),
        };
    }

    async findActiveUserByEmail(email: string) {
        return this.usersRepo
            .createQueryBuilder('user')
            .where('LOWER(user.email) = LOWER(:email)', { email })
            .andWhere('user.isActive = true')
            .select([
                'user.userId',
                'user.role',
                'user.googleSubject',
                'user.consumerType',
            ])
            .getOne();
    }

    async findActiveUserByGoogleSubject(googleSubject: string) {
        return this.usersRepo.findOne({
            where: { googleSubject, isActive: true },
            select: {
                userId: true,
                role: true,
                googleSubject: true,
                consumerType: true,
            },
        });
    }

    async linkGoogleSubject(userId: string, googleSubject: string) {
        const user = await this.usersRepo.findOne({ where: { userId, isActive: true } });
        if (!user || user.role !== RegisterableUserRole.MEMBER) {
            throw new ForbiddenException('Google sign-in is only available for members.');
        }
        if (user.googleSubject && user.googleSubject !== googleSubject) {
            throw new ConflictException('This member is linked to a different Google account.');
        }

        user.googleSubject = googleSubject;
        return this.usersRepo.save(user);
    }

    private async ensureEmailIsAvailable(email: string): Promise<void> {
        const existingUser = await this.usersRepo
            .createQueryBuilder('user')
            .withDeleted()
            .where('LOWER(user.email) = LOWER(:email)', { email })
            .select('user.userId')
            .getOne();
        const existingAdmin = await this.adminsRepo
            .createQueryBuilder('admin')
            .where('LOWER(admin.email) = LOWER(:email)', { email })
            .select('admin.adminId')
            .getOne();
        if (existingUser || existingAdmin) {
            throw new ConflictException('Email already exists');
        }
    }

    async findAll(actor: AuthUser) {
        let users: User[];
        if (actor.accountType === 'ADMIN' && actor.role === 'ADMIN') {
            users = await this.usersRepo.find({
                withDeleted: false,
                order: { createdAt: 'DESC' },
            });
        } else if (actor.role === RegisterableUserRole.MANAGER) {
            users = await this.usersRepo.find({
                where: { role: RegisterableUserRole.LAB_ASSISTANT },
                order: { createdAt: 'DESC' },
            });
        } else {
            throw new ForbiddenException('Use your userId to view your own account');
        }

        return {
            message: 'Users fetched successfully',
            count: users.length,
            data: users.map((user) => this.sanitize(user)),
        };
    }

    async findDeletedUsers(actor: AuthUser) {
        if (actor.accountType !== 'ADMIN' || actor.role !== 'ADMIN') {
            throw new ForbiddenException('Only admin can view deleted users');
        }

        const users = await this.usersRepo.find({
            withDeleted: true, 
            order: { deletedAt: 'DESC' }, 
        });

        return {
            message: 'Deleted users fetched successfully',
            count: users.length,
            data: users.map((user) => this.sanitizeDeleted(user)),
        };
    }

    async findOne(userId: string, actor: AuthUser) {
        if (!userId?.trim()) throw new BadRequestException('User ID is required');

        const isAdmin = actor.accountType === 'ADMIN' && actor.role === 'ADMIN';
        const user = await this.usersRepo.findOne({
            where: { userId },
            withDeleted: isAdmin,
        });
        if (!user) throw new NotFoundException(`User ${userId} not found`);

        if (!isAdmin) {
            const canViewSelf = actor.accountType === 'USER' && actor.userId === user.userId;
            const canManagerViewAssistant =
                actor.accountType === 'USER' &&
                actor.role === RegisterableUserRole.MANAGER &&
                user.role === RegisterableUserRole.LAB_ASSISTANT;
            if (!canViewSelf && !canManagerViewAssistant) {
                throw new ForbiddenException('You are not allowed to view this user');
            }
        }
        return { message: 'User found successfully', data: this.sanitize(user) };
    }

    //Nahian
    async findByUserId(userId: string) {
        return await this.usersRepo.findOne({
            where: {
                userId,
                isActive: true
            },
            select: {
                id: true,
                userId: true,
                role: true,
                isActive: true
            }
        });
    }
    //Nahian

    /*async update(userId: string, dto: UpdateUserDto, actor: AuthUser) {
        if (!userId?.trim()) throw new BadRequestException('User ID is required');
        const user = await this.usersRepo.findOne({ where: { userId } });
        if (!user) throw new NotFoundException(`User ${userId} not found`);

        const isAdmin = actor.accountType === 'ADMIN' && actor.role === 'ADMIN';
        const isSelf = actor.accountType === 'USER' && actor.userId === user.userId;
        if (!isAdmin && !isSelf) {
            throw new ForbiddenException('You can only update your own account');
        }
        if (!isAdmin && (dto.role !== undefined || dto.isActive !== undefined)) {
            throw new ForbiddenException('Only admin can change role or account status');
        }

        if (dto.email && dto.email !== user.email) {
            const emailOwner = await this.usersRepo.findOne({
                where: { email: dto.email },
                withDeleted: true,
            });
            if (emailOwner) throw new ConflictException('Email already exists');
        }

        if (dto.name !== undefined) user.name = dto.name;
        if (dto.email !== undefined) user.email = dto.email;
        if (dto.password !== undefined) user.passwordHash = await bcrypt.hash(dto.password, 12);
        if (isAdmin && dto.role !== undefined) user.role = dto.role;
        if (isAdmin && dto.isActive !== undefined) user.isActive = dto.isActive;

        const updatedUser = await this.usersRepo.save(user);
        return { message: 'User updated successfully', data: this.sanitize(updatedUser) };
    }*/

  //user update only for self
  async updateUserOnly(userId: string, dto: UpdateUserSelfDto, actor: AuthUser) {
    if (!userId?.trim()) throw new BadRequestException('User ID is required');
    
    const user = await this.usersRepo.findOne({ where: { userId } });
    if (!user) throw new NotFoundException(`User ${userId} not found`);

  
    if (actor.accountType !== 'USER' || actor.userId !== user.userId) {
      throw new ForbiddenException('You can only update your own account');
    }

    if (dto.email && dto.email !== user.email) {
      const emailOwner = await this.usersRepo.findOne({
        where: { email: dto.email },
        withDeleted: true,
      });
      if (emailOwner) throw new ConflictException('Email already exists');
    }

    // Capture the before-state before applying the requested changes.
    const oldName = user.name;
    const oldEmail = user.email;

    if (dto.name !== undefined) user.name = dto.name;
    if (dto.email !== undefined) user.email = dto.email;
    if (dto.password !== undefined) user.passwordHash = await bcrypt.hash(dto.password, 12);

    // Save the user and audit record atomically.
    const updatedUser = await this.usersRepo.manager.transaction(async (manager) => {
      const saved = await manager.getRepository(User).save(user);
      await this.auditService.logAction(
        manager,
        'UPDATE_USER_SELF',
        actor.userId,
        userId,
        { oldName, newName: dto.name, oldEmail, newEmail: dto.email },
        { updatedAt: new Date() },
      );
      return saved;
    });
    return { message: 'User updated successfully', data: this.sanitize(updatedUser) };
  }

  // Admin
  async updateAdminOnly(userId: string, dto: UpdateUserAdminDto, actor: AuthUser) {
    if (actor.accountType !== 'ADMIN' || actor.role !== 'ADMIN') {
      throw new ForbiddenException('Only admin can perform this action');
    }
    if (!userId?.trim()) throw new BadRequestException('User ID is required');
    
    const user = await this.usersRepo.findOne({
      where: { userId },
      relations: { memberProfile: true },
    });
    if (!user) throw new NotFoundException(`User ${userId} not found`);

    if (dto.email && dto.email !== user.email) {
      const emailOwner = await this.usersRepo.findOne({
        where: { email: dto.email },
        withDeleted: true,
      });
      if (emailOwner) throw new ConflictException('Email already exists');
    }

    const updatedRole = dto.role ?? user.role;
    const updatedConsumerType = dto.consumerType ?? user.consumerType;
    if (
      updatedRole === RegisterableUserRole.MEMBER &&
      updatedConsumerType === null
    ) {
      throw new BadRequestException(
        'A MEMBER account must have a consumer type: STUDENT or RESEARCHER.',
      );
    }
    if (
      dto.consumerType !== undefined &&
      updatedRole !== RegisterableUserRole.MEMBER
    ) {
      throw new BadRequestException(
        'Consumer type can only be set for a MEMBER account.',
      );
    }

    let profileToSave: MemberProfile | null = null;
    const profileDetailsChanged =
      dto.dateOfBirth !== undefined ||
      dto.guardianConsent !== undefined ||
      dto.guardianName !== undefined ||
      dto.guardianEmail !== undefined ||
      dto.consumerType !== undefined;
    if (
      updatedRole === RegisterableUserRole.MEMBER &&
      (!user.memberProfile || profileDetailsChanged)
    ) {
      profileToSave = this.createMemberProfile(user, {
        dateOfBirth:
          dto.dateOfBirth ?? user.memberProfile?.dateOfBirth ?? undefined,
        guardianConsent:
          dto.guardianConsent ??
          (user.memberProfile?.guardianConsentAt !== null &&
            user.memberProfile?.guardianConsentAt !== undefined),
        guardianName:
          dto.guardianName ?? user.memberProfile?.guardianName ?? undefined,
        guardianEmail:
          dto.guardianEmail ?? user.memberProfile?.guardianEmail ?? undefined,
      });
      if (user.memberProfile) {
        profileToSave.id = user.memberProfile.id;
        profileToSave.createdAt = user.memberProfile.createdAt;
        profileToSave.verificationStatus = VerificationStatus.UNVERIFIED;
        profileToSave.rejectionReason = null;
      }
    }

    if (dto.name !== undefined) user.name = dto.name;
    if (dto.email !== undefined) user.email = dto.email;
    if (dto.password !== undefined) user.passwordHash = await bcrypt.hash(dto.password, 12);
    user.role = updatedRole;
    user.consumerType = updatedConsumerType;
    if (dto.isActive !== undefined) user.isActive = dto.isActive;

    // Save the user and audit record atomically.
    const updatedUser = await this.usersRepo.manager.transaction(async (manager) => {
      const saved = await manager.getRepository(User).save(user);
      if (profileToSave) {
        profileToSave.user = saved;
        await manager.getRepository(MemberProfile).save(profileToSave);
      }
      await this.auditService.logAction(
        manager,
        'UPDATE_USER_ADMIN',
        actor.userId,
        userId,
        {
          name: saved.name,
          role: saved.role,
          consumerType: saved.consumerType,
          isActive: saved.isActive,
        },
        { updatedAt: new Date() },
      );
      return saved;
    });
    return { message: 'User updated successfully by Admin', data: this.sanitize(updatedUser) };
  }

    async remove(userId: string, actor: AuthUser) {
        if (actor.accountType !== 'ADMIN' || actor.role !== 'ADMIN') {
            throw new ForbiddenException('Only admin can delete user accounts');
        }
        if (!userId?.trim()) throw new BadRequestException('User ID is required');

        const user = await this.usersRepo.findOne({ where: { userId } });
        if (!user) throw new NotFoundException(`User ${userId} not found`);

        // Keep the soft-delete and audit record in the same transaction.
        const deletedAt = new Date();
        await this.usersRepo.manager.transaction(async (manager) => {
            const transactionUsersRepo = manager.getRepository(User);
            user.isActive = false;
            await transactionUsersRepo.save(user);
            await transactionUsersRepo.softDelete(user.id);
            await this.auditService.logAction(
                manager,
                'DELETE_USER',
                actor.userId,
                user.userId,
                { name: user.name },
                { deletedAt },
            );
        });
        return { message: 'User deleted successfully', userId: user.userId };
    }

    //Nahian
    async hardRemove(userId: string)
    {
        const user = await this.usersRepo.findOne({
            where: { userId, isActive: true },
            relations: { memberProfile: true, verificationDocuments: true },
        });
        
        if(!user)
            {
                throw new NotFoundException('Not Found User');
            }
        if (user.memberProfile || user.verificationDocuments?.length) {
            throw new ConflictException(
                'Users with verification records cannot be permanently deleted. Use soft delete to preserve their documents.',
            );
        }
        await this.usersRepo.remove(user);
        return { message: 'User permanently deleted successfully.',

        };//Nahian
        
        
    }
        
}
