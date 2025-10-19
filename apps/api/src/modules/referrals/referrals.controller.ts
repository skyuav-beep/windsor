import { Controller, Get, UseGuards } from '@nestjs/common';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

import { ReferralsService } from './referrals.service';

@Controller('referrals')
export class ReferralsController {
  constructor(private readonly referralsService: ReferralsService) {}

  @Get('tree')
  @UseGuards(JwtAuthGuard)
  tree(@CurrentUser('userId') userId: string) {
    return this.referralsService.getTree(userId);
  }
}
