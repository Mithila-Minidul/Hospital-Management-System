import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { PATIENT_GENDERS } from '../patients.constants';

function normalizeName({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value;
}

function trimText({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim() : value;
}

function trimOptionalText({ value }: TransformFnParams) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export class CreatePatientDto {
  @Transform(normalizeName)
  @IsString()
  @Length(1, 80)
  @Matches(/^[\p{L}\p{M} .'-]+$/u, {
    message: 'First name contains invalid characters',
  })
  firstName!: string;

  @Transform(normalizeName)
  @IsString()
  @Length(1, 80)
  @Matches(/^[\p{L}\p{M} .'-]+$/u, {
    message: 'Last name contains invalid characters',
  })
  lastName!: string;

  @IsDateString({ strict: true })
  dateOfBirth!: string;

  @IsIn(PATIENT_GENDERS)
  gender!: string;

  @Transform(trimText)
  @IsString()
  @Length(7, 30)
  @Matches(/^\+?[0-9][0-9\s()-]*$/, {
    message: 'Enter a valid phone number',
  })
  phone!: string;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(300)
  address?: string;
}
