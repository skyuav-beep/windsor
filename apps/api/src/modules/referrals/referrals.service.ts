import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ReferralsService {
  constructor(private readonly prisma: PrismaService) {}

  async getTree(userId: string) {
    const levelOne = await this.prisma.user.findMany({
      where: { referrerId: userId }
    });

    const levelOneIds = levelOne.map((user: { id: string }) => user.id);

    const levelTwo = levelOneIds.length
      ? await this.prisma.user.findMany({
          where: { referrerId: { in: levelOneIds } }
        })
      : [];

    return { levelOne, levelTwo };
  }
}
