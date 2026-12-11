import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsString,
  Length,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}.'’ -]*$/u;
const GENDERS = ['MALE', 'FEMALE', 'OTHER'] as const;

function normalizeName({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;
}

function normalizeEmail({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export class RegisterDto {
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password!: string;

  @Transform(normalizeName)
  @IsString()
  @Length(1, 80)
  @Matches(NAME_PATTERN, { message: 'First name contains invalid characters' })
  firstName!: string;

  @Transform(normalizeName)
  @IsString()
  @Length(1, 80)
  @Matches(NAME_PATTERN, { message: 'Last name contains invalid characters' })
  lastName!: string;

  @IsString()
  @IsIn(GENDERS, { message: 'Select a valid gender' })
  gender!: string;
}