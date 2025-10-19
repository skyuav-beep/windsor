import { IsOptional, IsString } from 'class-validator';

export class PayWithdrawalDto {
  @IsString()
  fromWalletId!: string;

  @IsString()
  txHash!: string;

  @IsOptional()
  @IsString()
  memo?: string;
}
