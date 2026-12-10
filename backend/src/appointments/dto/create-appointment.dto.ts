import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsDateString,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { APPOINTMENT_REASON_MAX_LENGTH } from '../appointments.constants';

function trimOptionalText({ value }: TransformFnParams) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export class CreateAppointmentDto {
  @IsString()
  @Length(1, 64)
  patientId!: string;

  @IsString()
  @Length(1, 64)
  doctorId!: string;

  @IsDateString({ strict: true })
  dateTime!: string;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(APPOINTMENT_REASON_MAX_LENGTH)
  reason?: string;
}
