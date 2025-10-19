import { Injectable } from '@nestjs/common';
import { BonusDistributeJobPayload, ProfitImportJobPayload } from '@windsor/core';

import { QueueService } from '../../common/services/queue.service';
import { PrismaService } from '../../prisma/prisma.service';

import { CreateProfitDto } from './dto/create-profit.dto';
import { CreateProfitImportDto } from './dto/import-profit.dto';


@Injectable()
export class ProfitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: QueueService
  ) {}

  async createManual(dto: CreateProfitDto) {
    const entry = await this.prisma.profitEntry.create({
      data: {
        userId: dto.userId,
        windsorAccountId: dto.windsorAccountId,
        amountUSD: dto.amountUSD,
        profitDate: new Date(dto.profitDate),
        note: dto.note ?? null
      }
    });
    await this.queue.enqueueBonusDistribute(this.buildBonusJobPayload([entry.id]));
    return entry;
  }

  async enqueueImport(requesterId: string, dto: CreateProfitImportDto): Promise<{ jobId: string | number }> {
    const payload: ProfitImportJobPayload = {
      entries: dto.entries,
      requestedBy: requesterId,
      requestedAt: new Date().toISOString()
    };
    const job = await this.queue.enqueueProfitImport(payload);
    return { jobId: job.id! }; // bullmq id는 string | number
  }

  listBonus(userId: string) {
    return this.prisma.bonusPayout.findMany({
      where: { beneficiaryId: userId },
      orderBy: { createdAt: 'desc' }
    });
  }

  private buildBonusJobPayload(profitEntryIds: string[]): BonusDistributeJobPayload {
    return {
      profitEntryIds,
      requestedAt: new Date().toISOString()
    };
  }
}
