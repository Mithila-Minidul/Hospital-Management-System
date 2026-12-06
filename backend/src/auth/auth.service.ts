import {
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();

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
      include: { role: true },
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

    return this.issueToken(user);
  }

  private issueToken(user: {
    id: string;
    email: string;
    status: string;
    role: { name: string };
  }) {
    const accessToken = this.jwt.sign({
      sub: user.id,
      email: user.email,
      role: user.role.name,
    });

    return {
      accessToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role.name,
        status: user.status,
      },
    };
  }
}