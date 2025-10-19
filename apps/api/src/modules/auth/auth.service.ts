import * as crypto from 'crypto';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import * as argon2 from 'argon2';

import { EmailService } from '../../common/services/email.service';
import { OtpService } from '../../common/services/otp.service';
import { TurnstileService } from '../../common/services/turnstile.service';
import { PrismaService } from '../../prisma/prisma.service';

import { LoginDto } from './dto/login.dto';
import { VerifyOtpDto } from './dto/otp.dto';
import { RegisterDto } from './dto/register.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly turnstile: TurnstileService,
    private readonly emailService: EmailService,
    private readonly otpService: OtpService
  ) {}

  async register(dto: RegisterDto, remoteIp?: string): Promise<void> {
    this.logger.debug(`Register request for ${dto.email}`);
    await this.turnstile.verify(dto.turnstileToken, remoteIp);

    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('EMAIL_ALREADY_REGISTERED');
    }

    let referrerId: string | undefined;
    if (dto.refCode) {
      const referrer = await this.prisma.user.findUnique({ where: { refCode: dto.refCode } });
      if (!referrer) {
        throw new BadRequestException('INVALID_REFERRAL_CODE');
      }
      referrerId = referrer.id;
    }

    const passwordHash = await argon2.hash(dto.password);
    const refCode = await this.generateUniqueRefCode();

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        nickname: dto.nickname,
        usdtAddress: dto.usdtAddress,
        role: UserRole.USER,
        refCode,
        referrerId
      }
    });

    const code = await this.createEmailVerification(user.id);
    await this.emailService.sendVerificationEmail(user.email, code);
  }

  async verifyEmail(dto: VerifyEmailDto): Promise<void> {
    this.logger.debug(`Verify email ${dto.email}`);
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) {
      throw new BadRequestException('EMAIL_NOT_FOUND');
    }

    if (user.emailVerifiedAt) {
      throw new BadRequestException('EMAIL_ALREADY_VERIFIED');
    }

    const verification = await this.prisma.emailVerification.findFirst({
      where: {
        userId: user.id,
        code: dto.code,
        consumedAt: null,
        expiresAt: { gt: new Date() }
      },
      orderBy: { createdAt: 'desc' }
    });

    if (!verification) {
      throw new BadRequestException('INVALID_OR_EXPIRED_CODE');
    }

    await this.prisma.$transaction([
      this.prisma.emailVerification.update({
        where: { id: verification.id },
        data: { consumedAt: new Date() }
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() }
      })
    ]);
  }

  async login(dto: LoginDto, remoteIp?: string): Promise<{ accessToken: string }> {
    this.logger.debug(`Login attempt for ${dto.email}`);
    await this.turnstile.verify(dto.turnstileToken, remoteIp);
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) {
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }

    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      throw new UnauthorizedException('INVALID_CREDENTIALS');
    }

    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException('EMAIL_NOT_VERIFIED');
    }

    const payload = { sub: user.id, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);

    return { accessToken };
  }

  async setupOtp(userId: string): Promise<{ secret: string; otpauthUrl: string }> {
    this.logger.debug(`OTP setup request for ${userId}`);
    return this.otpService.generateSecret(userId);
  }

  async verifyOtp(userId: string, dto: VerifyOtpDto): Promise<void> {
    this.logger.debug(`OTP verify request for ${userId}`);
    await this.otpService.verify(userId, dto.code);
  }

  private async generateUniqueRefCode(): Promise<string> {
    // 6자리 대문자 영숫자 코드
    const randomCode = () => crypto.randomBytes(3).toString('hex').toUpperCase();
    let code = randomCode();
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const exists = await this.prisma.user.findUnique({ where: { refCode: code } });
      if (!exists) {
        return code;
      }
      code = randomCode();
    }
  }

  private async createEmailVerification(userId: string): Promise<string> {
    const code = this.generateVerificationCode();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 30); // 30분
    await this.prisma.emailVerification.create({
      data: {
        userId,
        code,
        expiresAt
      }
    });
    return code;
  }

  private generateVerificationCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }
}
