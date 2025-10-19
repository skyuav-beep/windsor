import { IsEmail, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateWindsorAccountDto {
  @IsEmail()
  windsorEmail!: string;

  @IsNumber({ maxDecimalPlaces: 6 })
  investedAmount!: number;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
