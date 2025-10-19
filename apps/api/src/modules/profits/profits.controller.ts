import { Body, Controller, ForbiddenException, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

import { CreateProfitDto } from './dto/create-profit.dto';
import { CreateProfitImportDto } from './dto/import-profit.dto';
import { ProfitsService } from './profits.service';


@Controller()
export class ProfitsController {
  constructor(private readonly profitsService: ProfitsService) {}

  @Post('profits')
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser('role') role: UserRole, @Body() dto: CreateProfitDto) {
    if (role !== UserRole.ADMIN && role !== UserRole.MANAGER && role !== UserRole.OWNER) {
      throw new ForbiddenException();
    }
    return this.profitsService.createManual(dto);
  }

  @Post('profits/import')
  @HttpCode(202)
  @UseGuards(JwtAuthGuard)
  import(
    @CurrentUser('role') role: UserRole,
    @CurrentUser('userId') requesterId: string,
    @Body() dto: CreateProfitImportDto
  ): Promise<{ jobId: string | number }> {
    if (role !== UserRole.ADMIN && role !== UserRole.MANAGER && role !== UserRole.OWNER) {
      throw new ForbiddenException();
    }
    return this.profitsService.enqueueImport(requesterId, dto);
  }

  @Get('bonus-payouts')
  @UseGuards(JwtAuthGuard)
  listBonus(@CurrentUser('userId') userId: string) {
    return this.profitsService.listBonus(userId);
  }
}
