import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TurnstileVerifyResult } from '@windsor/core';

@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);
  private readonly secretKey: string;
  private readonly verifyUrl: string;

  private readonly bypass: boolean;

  constructor(private readonly config: ConfigService) {
    this.secretKey = this.config.get<string>('TURNSTILE_SECRET_KEY', '');
    this.verifyUrl =
      this.config.get<string>('TURNSTILE_VERIFY_URL') ??
      'https://challenges.cloudflare.com/turnstile/v0/siteverify';
    this.bypass = this.config.get<string>('TURNSTILE_BYPASS', 'false') === 'true';
  }

  async verify(responseToken: string, remoteIp?: string): Promise<TurnstileVerifyResult> {
    if (this.bypass) {
      this.logger.warn('Turnstile bypass enabled. Skipping verification.');
      return { success: true };
    }

    if (!this.secretKey) {
      this.logger.warn('TURNSTILE_SECRET_KEY is not configured. Skipping verification.');
      return { success: true };
    }

    const body = new URLSearchParams({
      secret: this.secretKey,
      response: responseToken
    });

    if (remoteIp) {
      body.append('remoteip', remoteIp);
    }

    const res = await fetch(this.verifyUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded'
      },
      body
    });

    if (!res.ok) {
      throw new BadRequestException('TURNSTILE_UNAVAILABLE');
    }

    const data = (await res.json()) as TurnstileVerifyResult;
    if (!data.success) {
      throw new BadRequestException('TURNSTILE_FAILED');
    }

    return data;
  }
}
