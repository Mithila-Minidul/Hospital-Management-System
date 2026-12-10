import { Transform, Type } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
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
import { PrescriptionItemDto } from './prescription.dto';

function trimText({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim() : value;
}

function trimOptionalText({ value }: TransformFnParams) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export class CreateRecordDto {
  @IsOptional()
  @IsString()
  @Length(1, 64)
  patientId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  doctorId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  appointmentId?: string;

  @Transform(trimText)
  @IsString()
  @Length(1, RECORD_DIAGNOSIS_MAX_LENGTH)
  diagnosis!: string;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(RECORD_SYMPTOMS_MAX_LENGTH)
  symptoms?: string;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(RECORD_TREATMENT_MAX_LENGTH)
  treatment?: string;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(RECORD_NOTES_MAX_LENGTH)
  notes?: string;

  @IsOptional()
  @Matches(RECORD_DATE_PATTERN, {
    message: 'Follow-up date must use the YYYY-MM-DD format',
  })
  followUpDate?: string;

  @IsOptional()
  @IsIn(RECORD_STATUSES)
  status?: RecordStatus;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PrescriptionItemDto)
  prescriptions?: PrescriptionItemDto[];
}
