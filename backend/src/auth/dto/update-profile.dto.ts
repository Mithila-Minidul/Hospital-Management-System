import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';

const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}.'’ -]*$/u;

function normalizeName({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;
}

const GENDERS = ['MALE', 'FEMALE', 'OTHER'] as const;

export class UpdateProfileDto {
  @IsOptional()
  @Transform(normalizeName)
  @IsString()
  @Length(1, 80)
  @Matches(NAME_PATTERN, { message: 'First name contains invalid characters' })
  firstName?: string;

  @IsOptional()
  @Transform(normalizeName)
  @IsString()
  @Length(1, 80)
  @Matches(NAME_PATTERN, { message: 'Last name contains invalid characters' })
  lastName?: string;

  @IsOptional()
  @IsString()
  @IsIn(GENDERS, { message: 'Select a valid gender' })
  gender?: string;
}