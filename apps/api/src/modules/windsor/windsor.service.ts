import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';

import { CreateWindsorAccountDto } from './dto/create-windsor-account.dto';
import { QueryWindsorDto } from './dto/query-windsor.dto';
import { UpdateWindsorAccountDto } from './dto/update-windsor-account.dto';

@Injectable()
export class WindsorService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, dto: CreateWindsorAccountDto) {
    return this.prisma.windsorAccount.create({
      data: {
        userId,
        windsorEmail: dto.windsorEmail,
        investedAmount: dto.investedAmount,
        currency: dto.currency ?? 'USD'
      }
    });
  }

  findAll(query: QueryWindsorDto) {
    return this.prisma.windsorAccount.findMany({
      where: {
        userId: query.userId,
        status: query.status
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  update(id: string, dto: UpdateWindsorAccountDto) {
    return this.prisma.windsorAccount.update({
      where: { id },
      data: {
        status: dto.status,
        updatedAt: new Date()
      }
    });
  }
}
