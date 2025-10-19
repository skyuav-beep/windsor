import { Injectable } from '@nestjs/common';
import { WithdrawalStatus } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';

import { CreateWithdrawalDto } from './dto/create-withdrawal.dto';
import { PayWithdrawalDto } from './dto/pay-withdrawal.dto';

@Injectable()
export class WithdrawalsService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateWithdrawalDto) {
    return this.prisma.withdrawalRequest.create({
      data: {
        userId,
        amountUSD: dto.amountUSD,
        network: dto.network ?? 'BEP20',
        address: dto.address,
        status: WithdrawalStatus.PENDING
      }
    });
  }

  list(userId?: string) {
    return this.prisma.withdrawalRequest.findMany({
      where: userId ? { userId } : undefined,
      orderBy: { createdAt: 'desc' }
    });
  }

  pay(id: string, dto: PayWithdrawalDto) {
    return this.prisma.withdrawalRequest.update({
      where: { id },
      data: {
        status: WithdrawalStatus.PAID,
        txHash: dto.txHash
      }
    });
  }
}
