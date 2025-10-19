import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AnnouncementsModule } from './modules/announcements/announcements.module';
import { AuthModule } from './modules/auth/auth.module';
import { ProfitsModule } from './modules/profits/profits.module';
import { ReferralsModule } from './modules/referrals/referrals.module';
import { SettingsModule } from './modules/settings/settings.module';
import { TicketsModule } from './modules/tickets/tickets.module';
import { UsersModule } from './modules/users/users.module';
import { WindsorModule } from './modules/windsor/windsor.module';
import { WithdrawalsModule } from './modules/withdrawals/withdrawals.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env'] }),
    PrismaModule,
    AuthModule,
    UsersModule,
    WindsorModule,
    ProfitsModule,
    WithdrawalsModule,
    SettingsModule,
    AnnouncementsModule,
    TicketsModule,
    ReferralsModule
  ]
})
export class AppModule {}
