import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryService, type ImageUpload } from '../cloudinary/cloudinary.service';
import {
  REFRESH_TOKEN_TTL_MS,
  SESSION_REFRESH_TOKEN_TTL_MS,
} from './auth.constants';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

type UserWithRole = {
  id: string;
  email: string;
  status: string;
  firstName: string | null;
  lastName: string | null;
  gender: string | null;
  avatarUrl: string | null;
  doctorProfile?: { firstName: string | null; lastName: string | null } | null;
  role: { name: string };
};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly cloudinary: CloudinaryService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();

    const allowedDomains = this.allowedEmailDomains();

    if (
      !allowedDomains.includes('*') &&
      !allowedDomains.includes(emailDomain(email))
    ) {
      throw new BadRequestException(
        'Registration is limited to approved hospital email addresses. Use your hospital email.',
      );
    }

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const unassignedRole = await this.prisma.role.findUnique({
      where: { name: 'UNASSIGNED' },
    });

    if (!unassignedRole) {
      throw new InternalServerErrorException(
        'UNASSIGNED role is missing from the database',
      );
    }

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash: await argon2.hash(dto.password, {
          type: argon2.argon2id,
        }),
        roleId: unassignedRole.id,
        status: 'PENDING',
        firstName: dto.firstName,
        lastName: dto.lastName,
        gender: dto.gender,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'USER_REGISTERED',
        entity: 'User',
        entityId: user.id,
      },
    });

    return {
      id: user.id,
      email: user.email,
      status: user.status,
      message: 'Account created. Wait for admin approval before signing in.',
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
      include: {
        role: true,
        doctorProfile: { select: { firstName: true, lastName: true } },
      },
    });

    if (!user || !(await argon2.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status === 'PENDING') {
      throw new ForbiddenException('Account awaiting admin approval');
    }

    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException('Account is not active');
    }

    await this.prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'USER_LOGIN',
        entity: 'User',
        entityId: user.id,
      },
    });

    return this.createSession(user, dto.rememberMe === true);
  }

  async refresh(rawToken?: string, rememberMe = false) {
    if (!rawToken) {
      throw new UnauthorizedException('Missing refresh token');
    }

    const stored = await this.prisma.refreshToken.findUnique({
      where: { token: this.hashToken(rawToken) },
      include: {
        user: {
          include: {
            role: true,
            doctorProfile: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });

    if (!stored) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (stored.revoked) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revoked: false },
        data: { revoked: true },
      });

      await this.prisma.auditLog.create({
        data: {
          userId: stored.userId,
          action: 'USER_REFRESH_TOKEN_REUSE',
          entity: 'User',
          entityId: stored.userId,
        },
      });

      throw new UnauthorizedException('Refresh token has already been used');
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    if (stored.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active');
    }

    const newRawToken = this.generateRefreshToken();

    const rotated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.refreshToken.updateMany({
        where: { id: stored.id, revoked: false },
        data: { revoked: true },
      });

      if (result.count !== 1) {
        return false;
      }

      await tx.refreshToken.create({
        data: {
          token: this.hashToken(newRawToken),
          userId: stored.userId,
          expiresAt: this.refreshTokenExpiry(rememberMe),
        },
      });

      return true;
    });

    if (!rotated) {
      throw new UnauthorizedException('Refresh token has already been used');
    }

    return {
      accessToken: this.signAccessToken(stored.user),
      refreshToken: newRawToken,
      user: this.toPublicUser(stored.user),
    };
  }

  async logout(rawToken?: string) {
    if (!rawToken) return;

    const stored = await this.prisma.refreshToken.findUnique({
      where: { token: this.hashToken(rawToken) },
    });

    if (!stored || stored.revoked) return;

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revoked: true },
      }),
      this.prisma.auditLog.create({
        data: {
          userId: stored.userId,
          action: 'USER_LOGOUT',
          entity: 'User',
          entityId: stored.userId,
        },
      }),
    ]);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new UnauthorizedException('Account not found');
    }

    const valid = await argon2.verify(user.passwordHash, dto.currentPassword);

    if (!valid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const passwordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revoked: false },
        data: { revoked: true },
      }),
      this.prisma.auditLog.create({
        data: {
          userId,
          action: 'USER_PASSWORD_CHANGED',
          entity: 'User',
          entityId: userId,
        },
      }),
    ]);
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, doctorProfile: { select: { id: true } } },
    });

    if (!existing) {
      throw new UnauthorizedException('Account not found');
    }

    const data: Prisma.UserUpdateInput = {};

    if (dto.firstName !== undefined) data.firstName = dto.firstName;
    if (dto.lastName !== undefined) data.lastName = dto.lastName;
    if (dto.gender !== undefined) data.gender = dto.gender;

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No profile changes were supplied');
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data,
        include: {
          role: true,
          doctorProfile: { select: { firstName: true, lastName: true } },
        },
      });

      if (
        existing.doctorProfile &&
        (dto.firstName !== undefined || dto.lastName !== undefined)
      ) {
        await tx.doctor.update({
          where: { id: existing.doctorProfile.id },
          data: {
            ...(dto.firstName !== undefined ? { firstName: dto.firstName } : {}),
            ...(dto.lastName !== undefined ? { lastName: dto.lastName } : {}),
          },
        });
      }

      return updated;
    });

    return this.toPublicUser(user);
  }

  async updateAvatar(userId: string, file: ImageUpload | undefined) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, avatarPublicId: true },
    });

    if (!user) {
      throw new UnauthorizedException('Account not found');
    }

    const image = await this.cloudinary.uploadAvatar(file, 'avatars');

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: image.url, avatarPublicId: image.publicId },
      include: {
        role: true,
        doctorProfile: { select: { firstName: true, lastName: true } },
      },
    });

    await this.cloudinary.deleteImage(user.avatarPublicId);

    return this.toPublicUser(updated);
  }

  async removeAvatar(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, avatarPublicId: true },
    });

    if (!user) {
      throw new UnauthorizedException('Account not found');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: null, avatarPublicId: null },
      include: {
        role: true,
        doctorProfile: { select: { firstName: true, lastName: true } },
      },
    });

    await this.cloudinary.deleteImage(user.avatarPublicId);

    return this.toPublicUser(updated);
  }

  private async createSession(user: UserWithRole, rememberMe = false) {
    const refreshToken = this.generateRefreshToken();

    await this.prisma.refreshToken.create({
      data: {
        token: this.hashToken(refreshToken),
        userId: user.id,
        expiresAt: this.refreshTokenExpiry(rememberMe),
      },
    });

    return {
      accessToken: this.signAccessToken(user),
      refreshToken,
      user: this.toPublicUser(user),
    };
  }

  private signAccessToken(user: UserWithRole) {
    return this.jwt.sign({
      sub: user.id,
      email: user.email,
      role: user.role.name,
    });
  }

  private toPublicUser(user: UserWithRole) {
    return {
      id: user.id,
      email: user.email,
      role: user.role.name,
      status: user.status,
      firstName: user.firstName ?? user.doctorProfile?.firstName ?? null,
      lastName: user.lastName ?? user.doctorProfile?.lastName ?? null,
      gender: user.gender,
      avatarUrl: user.avatarUrl,
    };
  }

  private generateRefreshToken() {
    return randomBytes(48).toString('base64url');
  }

  private allowedEmailDomains(): string[] {
    const raw = this.config.get<string>('ALLOWED_EMAIL_DOMAINS');
    const value = (raw ?? 'medicore.test,hms.test').toLowerCase();

    return value
      .split(',')
      .map((domain) => domain.trim().replace(/^@/, ''))
      .filter(Boolean);
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private refreshTokenExpiry(rememberMe = false) {
    const ttl = rememberMe
      ? REFRESH_TOKEN_TTL_MS
      : SESSION_REFRESH_TOKEN_TTL_MS;
    return new Date(Date.now() + ttl);
  }
}

function emailDomain(email: string): string {
  const at = email.lastIndexOf('@');
  return at >= 0 ? email.slice(at + 1).toLowerCase() : '';
}