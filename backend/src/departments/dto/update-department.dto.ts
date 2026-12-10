import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  DEPARTMENT_NAME_PATTERN,
  DEPARTMENT_PHONE_PATTERN,
} from '../departments.constants';

function normalizeName({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;
}

function trimOptionalText({ value }: TransformFnParams) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export class UpdateDepartmentDto {
  @IsOptional()
  @Transform(normalizeName)
  @IsString()
  @Length(2, 80)
  @Matches(DEPARTMENT_NAME_PATTERN, {
    message: 'Department name contains invalid characters',
  })
  name?: string;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(160)
  location?: string | null;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @Length(7, 30)
  @Matches(DEPARTMENT_PHONE_PATTERN, {
    message: 'Enter a valid department phone number',
  })
  phone?: string | null;
}
