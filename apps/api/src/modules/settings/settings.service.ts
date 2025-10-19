import { Injectable } from '@nestjs/common';
import { AppConfig, appConfigSchema, defaultAppConfig } from '@windsor/core';

import { PrismaService } from '../../prisma/prisma.service';

import { UpdateSettingsDto } from './dto/update-settings.dto';

const APP_CONFIG_KEY = 'app.config';
@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getConfig(): Promise<AppConfig> {
    const row = await this.prisma.setting.findUnique({ where: { key: APP_CONFIG_KEY } });
    return row?.valueJSON ? appConfigSchema.parse(row.valueJSON) : defaultAppConfig;
  }

  async updateConfig(dto: UpdateSettingsDto): Promise<AppConfig> {
    const payload = appConfigSchema.parse(dto);

    await this.prisma.setting.upsert({
      where: { key: APP_CONFIG_KEY },
      create: { key: APP_CONFIG_KEY, valueJSON: payload },
      update: { valueJSON: payload }
    });

    return payload;
  }
}
