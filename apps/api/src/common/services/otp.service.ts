import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { authenticator } from 'otplib';

import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  private readonly issuer: string;

  constructor(private readonly prisma: PrismaService, config: ConfigService) {
    this.issuer = config.get<string>('OTP_ISSUER') ?? 'Windsor Broker';
  }

  async generateSecret(userId: string): Promise<{ secret: string; otpauthUrl: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('USER_NOT_FOUND');
    }

    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(user.email, this.issuer, secret);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        otpSecret: secret,
        otpEnabled: false
      }
    });

    return { secret, otpauthUrl };
  }

  async verify(userId: string, code: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.otpSecret) {
      throw new BadRequestException('OTP_NOT_SETUP');
    }

    const isValid = authenticator.verify({ token: code, secret: user.otpSecret });
    if (!isValid) {
      throw new BadRequestException('OTP_INVALID');
    }

    if (!user.otpEnabled) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { otpEnabled: true }
      });
      this.logger.debug(`OTP enabled for ${user.email}`);
    }
  }
}
