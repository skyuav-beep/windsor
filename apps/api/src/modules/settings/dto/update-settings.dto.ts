import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsEnum, IsNumber, IsObject, IsOptional, IsString, ValidateNested } from 'class-validator';

enum BonusMode {
  SYNC = 'sync',
  ASYNC = 'async'
}

class BonusLevelDto {
  @IsNumber({ maxDecimalPlaces: 4 })
  level!: number;

  @IsNumber({ maxDecimalPlaces: 4 })
  percent!: number;
}

class BonusConfigDto {
  @IsEnum(BonusMode)
  mode!: BonusMode;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BonusLevelDto)
  levels!: BonusLevelDto[];

  @IsNumber({ maxDecimalPlaces: 6 })
  minUnit!: number;
}

class WithdrawConfigDto {
  @IsNumber({ maxDecimalPlaces: 6 })
  feeUSD!: number;

  @IsNumber({ maxDecimalPlaces: 6 })
  minUSD!: number;

  @IsNumber({ maxDecimalPlaces: 6 })
  dailyCapUSD!: number;
}

class SecurityConfigDto {
  @IsBoolean()
  otpRequiredOnPayout!: boolean;
}

class AdminUiConfigDto {
  @IsString()
  themeDefault!: string;
}

export class UpdateSettingsDto {
  @ValidateNested()
  @Type(() => BonusConfigDto)
  bonus!: BonusConfigDto;

  @ValidateNested()
  @Type(() => WithdrawConfigDto)
  withdraw!: WithdrawConfigDto;

  @ValidateNested()
  @Type(() => SecurityConfigDto)
  security!: SecurityConfigDto;

  @ValidateNested()
  @Type(() => AdminUiConfigDto)
  adminUi!: AdminUiConfigDto;

  @IsOptional()
  @IsObject()
  integrations?: Record<string, unknown>;
}
