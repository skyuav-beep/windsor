import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsEmail,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested
} from 'class-validator';

class ProfitImportEntryDto {
  @IsEmail()
  userEmail!: string;

  @IsEmail()
  windsorEmail!: string;

  @IsNumber({ maxDecimalPlaces: 6 })
  amountUSD!: number;

  @IsDateString()
  profitDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string;
}

export class CreateProfitImportDto {
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ProfitImportEntryDto)
  entries!: ProfitImportEntryDto[];
}

export type ProfitImportEntry = ProfitImportEntryDto;
