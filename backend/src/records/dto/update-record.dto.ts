import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  RECORD_DATE_PATTERN,
  RECORD_DIAGNOSIS_MAX_LENGTH,
  RECORD_NOTES_MAX_LENGTH,
  RECORD_STATUSES,
  RECORD_SYMPTOMS_MAX_LENGTH,
  RECORD_TREATMENT_MAX_LENGTH,
  type RecordStatus,
} from '../records.constants';

function trimText({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim() : value;
}

function trimNullableText({ value }: TransformFnParams) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export class UpdateRecordDto {
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(1, RECORD_DIAGNOSIS_MAX_LENGTH)
  diagnosis?: string;

  @IsOptional()
  @Transform(trimNullableText)
  @IsString()
  @MaxLength(RECORD_SYMPTOMS_MAX_LENGTH)
  symptoms?: string | null;

  @IsOptional()
  @Transform(trimNullableText)
  @IsString()
  @MaxLength(RECORD_TREATMENT_MAX_LENGTH)
  treatment?: string | null;

  @IsOptional()
  @Transform(trimNullableText)
  @IsString()
  @MaxLength(RECORD_NOTES_MAX_LENGTH)
  notes?: string | null;

  @IsOptional()
  @Matches(RECORD_DATE_PATTERN, {
    message: 'Follow-up date must use the YYYY-MM-DD format',
  })
  followUpDate?: string | null;

  @IsOptional()
  @IsIn(RECORD_STATUSES)
  status?: RecordStatus;
}
