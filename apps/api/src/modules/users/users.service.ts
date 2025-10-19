import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async me(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        nickname: true,
        role: true,
        refCode: true,
        referrerId: true,
        usdtAddress: true,
        otpEnabled: true,
        telegramChatId: true,
        emailVerifiedAt: true,
        createdAt: true,
        updatedAt: true
      }
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: dto,
      select: {
        id: true,
        email: true,
        nickname: true,
        refCode: true,
        referrerId: true,
        usdtAddress: true,
        telegramChatId: true,
        updatedAt: true
      }
    });

    return updated;
  }
}
