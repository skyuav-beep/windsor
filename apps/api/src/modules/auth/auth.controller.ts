import { Body, Controller, HttpCode, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { VerifyOtpDto } from './dto/otp.dto';
import { RegisterDto } from './dto/register.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(204)
  register(@Req() req: Request, @Body() dto: RegisterDto): Promise<void> {
    return this.authService.register(dto, this.extractIp(req));
  }

  @Post('verify-email')
  verifyEmail(@Body() dto: VerifyEmailDto): Promise<void> {
    return this.authService.verifyEmail(dto);
  }

  @Post('login')
  login(@Req() req: Request, @Body() dto: LoginDto): Promise<{ accessToken: string }> {
    return this.authService.login(dto, this.extractIp(req));
  }

  @Post('otp/setup')
  @UseGuards(JwtAuthGuard)
  setupOtp(@CurrentUser('userId') userId: string): Promise<{ secret: string; otpauthUrl: string }> {
    return this.authService.setupOtp(userId);
  }

  @Post('otp/verify')
  @HttpCode(204)
  @UseGuards(JwtAuthGuard)
  verifyOtp(@CurrentUser('userId') userId: string, @Body() dto: VerifyOtpDto): Promise<void> {
    return this.authService.verifyOtp(userId, dto);
  }

  private extractIp(req: Request): string | undefined {
    return (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ?? req.ip;
  }
}
