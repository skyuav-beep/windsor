import { IsEmail, IsOptional, IsString, IsStrongPassword } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsStrongPassword({ minLength: 8, minSymbols: 0 })
  password!: string;

  @IsString()
  nickname!: string;

  @IsOptional()
  @IsString()
  usdtAddress?: string;

  @IsOptional()
  @IsString()
  refCode?: string;

  @IsString()
  turnstileToken!: string;
}
