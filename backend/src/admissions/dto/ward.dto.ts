import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  WARD_DAILY_RATE_MAX,
  WARD_DESCRIPTION_MAX_LENGTH,
  WARD_FLOOR_MAX_LENGTH,
  WARD_NAME_MAX_LENGTH,
  WARD_TYPES,
  type WardType,
} from '../admissions.constants';

export class CreateWardDto {
  @IsString()
  @Length(2, WARD_NAME_MAX_LENGTH)
  name!: string;

  @IsIn(WARD_TYPES)
  type!: WardType;

  @IsOptional()
  @IsString()
  @MaxLength(WARD_FLOOR_MAX_LENGTH)
  floor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(WARD_DESCRIPTION_MAX_LENGTH)
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(WARD_DAILY_RATE_MAX)
  dailyRate?: number;
}

export class UpdateWardDto {
  @IsOptional()
  @IsString()
  @Length(2, WARD_NAME_MAX_LENGTH)
  name?: string;

  @IsOptional()
  @IsIn(WARD_TYPES)
  type?: WardType;

  @IsOptional()
  @IsString()
  @MaxLength(WARD_FLOOR_MAX_LENGTH)
  floor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(WARD_DESCRIPTION_MAX_LENGTH)
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(WARD_DAILY_RATE_MAX)
  dailyRate?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
