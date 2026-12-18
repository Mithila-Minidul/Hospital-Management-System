import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsOptional,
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

function normalizeRole({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class CreateUserDto {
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

  @IsOptional()
  @IsIn(GENDERS, { message: 'Select a valid gender' })
  gender?: string;

  @Transform(normalizeRole)
  @IsString()
  @Length(1, 50)
  roleName!: string;
}
