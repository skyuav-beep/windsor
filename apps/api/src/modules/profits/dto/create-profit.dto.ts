import { IsDateString, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateProfitDto {
  @IsString()
  userId!: string;

  @IsString()
  windsorAccountId!: string;

  @IsNumber({ maxDecimalPlaces: 6 })
  amountUSD!: number;

  @IsDateString()
  profitDate!: string;

  @IsOptional()
  @IsString()
  note?: string;
}
