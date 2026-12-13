import { Transform, Type } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  DOCTOR_LICENSE_PATTERN,
  DOCTOR_NAME_PATTERN,
  DOCTOR_PHONE_PATTERN,
  DOCTOR_STATUSES,
} from '../doctors.constants';

function normalizeName({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;
}

function trimText({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim() : value;
}

function trimNullableText({ value }: TransformFnParams) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeEmail({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export class UpdateDoctorDto {
  @IsOptional()
  @Transform(normalizeEmail)
  @IsEmail()
  @MaxLength(160)
  email?: string;

  @IsOptional()
  @Transform(normalizeName)
  @IsString()
  @Length(1, 80)
  @Matches(DOCTOR_NAME_PATTERN, {
    message: 'First name contains invalid characters',
  })
  firstName?: string;

  @IsOptional()
  @Transform(normalizeName)
  @IsString()
  @Length(1, 80)
  @Matches(DOCTOR_NAME_PATTERN, {
    message: 'Last name contains invalid characters',
  })
  lastName?: string;

  @IsOptional()
  @IsIn(['MALE', 'FEMALE', 'OTHER'], { message: 'Select a valid gender' })
  gender?: string;

  @IsOptional()
  @Transform(trimNullableText)
  @IsString()
  @Length(7, 30)
  @Matches(DOCTOR_PHONE_PATTERN, {
    message: 'Enter a valid phone number',
  })
  phone?: string | null;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  departmentId?: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(2, 120)
  specialization?: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(2, 60)
  @Matches(DOCTOR_LICENSE_PATTERN, {
    message: 'Enter a valid medical license number',
  })
  licenseNumber?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10000000)
  consultationFee?: number;

  @IsOptional()
  @Transform(trimNullableText)
  @IsString()
  @MaxLength(1000)
  bio?: string | null;

  @IsOptional()
  @IsIn(DOCTOR_STATUSES)
  status?: string;
}
