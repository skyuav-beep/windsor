import { Body, Controller, ForbiddenException, Get, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

import { AnnouncementsService } from './announcements.service';
import { CreateAnnouncementDto } from './dto/create-announcement.dto';

@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcementsService: AnnouncementsService) {}

  @Get()
  list() {
    return this.announcementsService.list();
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser('role') role: UserRole, @Body() dto: CreateAnnouncementDto) {
    if (role !== UserRole.ADMIN && role !== UserRole.MANAGER && role !== UserRole.OWNER) {
      throw new ForbiddenException();
    }
    return this.announcementsService.create(dto);
  }
}
