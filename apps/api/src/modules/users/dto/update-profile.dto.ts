import { IsOptional, IsString } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  nickname?: string;

  @IsOptional()
  @IsString()
  usdtAddress?: string;

  @IsOptional()
  @IsString()
  telegramChatId?: string;
}
