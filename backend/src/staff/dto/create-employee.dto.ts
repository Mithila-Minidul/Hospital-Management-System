import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { STAFF_EMPLOYEE_ROLES } from '../staff.constants';

const GENDERS = ['MALE', 'FEMALE', 'OTHER'] as const;
const NAME_PATTERN = /^[\p{L}\p{M} .'-]+$/u;

function normalizeName({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;
}

function normalizeEmail({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

function trimText({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim() : value;
}

function normalizeRole({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class CreateEmployeeDto {
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @IsString()
  @Length(8, 72)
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

  @Transform(normalizeRole)
  @IsIn(STAFF_EMPLOYEE_ROLES, { message: 'Select a valid staff role' })
  role!: string;

  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  departmentId!: string;

  @Transform(trimText)
  @IsString()
  @Length(2, 120)
  designation!: string;
}
