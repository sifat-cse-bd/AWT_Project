import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { AdminService } from '../admin/admin.service.js';
import { RegisterableUserRole } from '../users/dto/create-user.dto.js';
import type { AuthRole } from './auth-user.js';
import type { GoogleLoginDto } from './dtos/google-login.dto.js';
import type { RegisterMemberDto } from './dtos/register-member.dto.js';
import { UsersService } from '../users/users.service.js';

@Injectable()
export class AuthService {
  private readonly googleClient = new OAuth2Client();

  constructor(
    private readonly usersService: UsersService,
    private readonly adminService: AdminService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(userId: string, password: string) {
    const user = await this.usersService.findByUserIdForAuth(userId);
    if (user) {
      if (!(await bcrypt.compare(password, user.passwordHash))) {
        //compares typed pw with db hashedpw
        throw new UnauthorizedException('Invalid user ID or password');
      }

      return this.createAccessToken(user.userId, user.role, 'USER');
    }

    const admin = await this.adminService.findForLogin(userId);
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      throw new UnauthorizedException('Invalid user ID or password');
    }

    return this.createAccessToken(admin.adminId, 'ADMIN', 'ADMIN');
  }

  async registerMember(dto: RegisterMemberDto) {
    const result = await this.usersService.registerMember(dto);
    return {
      accessToken: await this.createAccessToken(
        result.data.userId,
        RegisterableUserRole.MEMBER,
        'USER',
      ),
      user: result.data,
    };
  }

  async loginWithGoogle(dto: GoogleLoginDto) {
    const clientId = this.configService.get<string>('GOOGLE_CLIENT_ID')?.trim();
    if (!clientId) {
      throw new ServiceUnavailableException(
        'Google sign-in is not configured.',
      );
    }

    const payload = await this.verifyGoogleToken(dto.idToken, clientId);

    const linkedUser = await this.usersService.findActiveUserByGoogleSubject(
      payload.sub,
    );
    if (linkedUser) {
      if (linkedUser.role !== RegisterableUserRole.MEMBER) {
        throw new ForbiddenException(
          'Google sign-in is only available for members.',
        );
      }
      return this.createAccessToken(linkedUser.userId, linkedUser.role, 'USER');
    }

    const email = payload.email.toLowerCase();
    const existingUser = await this.usersService.findActiveUserByEmail(email);
    if (existingUser) {
      if (existingUser.role !== RegisterableUserRole.MEMBER) {
        throw new ForbiddenException(
          'Google sign-in is only available for members.',
        );
      }
      if (existingUser.googleSubject) {
        throw new ForbiddenException(
          'This account is linked to a different Google account.',
        );
      }

      const user = await this.usersService.linkGoogleSubject(
        existingUser.userId,
        payload.sub,
      );
      return this.createAccessToken(user.userId, user.role, 'USER');
    }

    if (!dto.consumerType || !dto.dateOfBirth) {
      throw new BadRequestException(
        'First-time Google sign-in needs consumerType and dateOfBirth to create a member account.',
      );
    }

    const emailName = email.split('@')[0] || 'ChemFlow Member';
    const result = await this.usersService.registerMember(
      {
        name: payload.name?.trim() || emailName,
        email,
        password: randomBytes(32).toString('hex'),
        consumerType: dto.consumerType,
        dateOfBirth: dto.dateOfBirth,
        guardianConsent: dto.guardianConsent,
        guardianName: dto.guardianName,
        guardianEmail: dto.guardianEmail,
      },
      payload.sub,
    );
    return {
      ...(await this.createAccessToken(
        result.data.userId,
        RegisterableUserRole.MEMBER,
        'USER',
      )),
      user: result.data,
    };
  }

  private async verifyGoogleToken(
    idToken: string,
    clientId: string,
  ): Promise<{ sub: string; email: string; name?: string }> {
    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken,
        audience: clientId,
      });
      const payload = ticket.getPayload();
      if (!payload?.sub || !payload.email || payload.email_verified !== true) {
        throw new UnauthorizedException(
          'Google must provide a verified email address.',
        );
      }
      return {
        sub: payload.sub,
        email: payload.email,
        name: payload.name,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Google ID token is invalid or expired.');
    }
  }

  private async createAccessToken(
    userId: string,
    role: AuthRole,
    accountType: 'USER' | 'ADMIN',
  ): Promise<{ accessToken: string }> {
    return {
      accessToken: await this.jwtService.signAsync({
        sub: userId,
        userId,
        role,
        accountType,
      }),
    };
  }
}
