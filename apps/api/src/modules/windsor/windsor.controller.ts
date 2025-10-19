import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards
} from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

import { CreateWindsorAccountDto } from './dto/create-windsor-account.dto';
import { QueryWindsorDto } from './dto/query-windsor.dto';
import { UpdateWindsorAccountDto } from './dto/update-windsor-account.dto';
import { WindsorService } from './windsor.service';


@Controller('windsor-accounts')
export class WindsorController {
  constructor(private readonly windsorService: WindsorService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser('userId') userId: string, @Body() dto: CreateWindsorAccountDto) {
    return this.windsorService.create(userId, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: QueryWindsorDto) {
    if (user.role === UserRole.ADMIN || user.role === UserRole.OWNER) {
      return this.windsorService.findAll(query);
    }
    return this.windsorService.findAll({ ...query, userId: user.userId });
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @CurrentUser('role') role: UserRole,
    @Param('id') id: string,
    @Body() dto: UpdateWindsorAccountDto
  ) {
    if (role !== UserRole.ADMIN && role !== UserRole.OWNER) {
      throw new ForbiddenException();
    }
    return this.windsorService.update(id, dto);
  }
}
