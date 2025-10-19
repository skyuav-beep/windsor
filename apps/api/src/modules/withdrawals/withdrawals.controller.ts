import { Body, Controller, ForbiddenException, Get, Param, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

import { CreateWithdrawalDto } from './dto/create-withdrawal.dto';
import { PayWithdrawalDto } from './dto/pay-withdrawal.dto';
import { WithdrawalsService } from './withdrawals.service';


@Controller('withdrawals')
export class WithdrawalsController {
  constructor(private readonly withdrawalsService: WithdrawalsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser('userId') userId: string, @Body() dto: CreateWithdrawalDto) {
    return this.withdrawalsService.create(userId, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  list(@CurrentUser() user: AuthenticatedUser) {
    if (user.role === UserRole.ADMIN || user.role === UserRole.MANAGER || user.role === UserRole.OWNER) {
      return this.withdrawalsService.list();
    }
    return this.withdrawalsService.list(user.userId);
  }

  @Post(':id/pay')
  @UseGuards(JwtAuthGuard)
  pay(
    @CurrentUser('role') role: UserRole,
    @Param('id') id: string,
    @Body() dto: PayWithdrawalDto
  ) {
    if (role !== UserRole.ADMIN && role !== UserRole.MANAGER && role !== UserRole.OWNER) {
      throw new ForbiddenException();
    }
    return this.withdrawalsService.pay(id, dto);
  }
}
