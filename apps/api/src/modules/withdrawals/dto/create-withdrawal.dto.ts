import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateWithdrawalDto {
  @IsNumber({ maxDecimalPlaces: 6 })
  amountUSD!: number;

  @IsOptional()
  @IsString()
  network?: string;

  @IsString()
  address!: string;
}
