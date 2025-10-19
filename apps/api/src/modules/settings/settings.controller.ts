import { Body, Controller, ForbiddenException, Get, Put, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SettingsService } from './settings.service';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @UseGuards(JwtAuthGuard)
  getConfig(@CurrentUser('role') role: UserRole) {
    if (role !== UserRole.ADMIN && role !== UserRole.MANAGER && role !== UserRole.OWNER) {
      throw new ForbiddenException();
    }
    return this.settingsService.getConfig();
  }

  @Put()
  @UseGuards(JwtAuthGuard)
  updateConfig(@CurrentUser('role') role: UserRole, @Body() dto: UpdateSettingsDto) {
    if (role !== UserRole.ADMIN && role !== UserRole.OWNER) {
      throw new ForbiddenException();
    }
    return this.settingsService.updateConfig(dto);
  }
}
