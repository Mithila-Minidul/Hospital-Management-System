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

function trimNullableText({ value }: TransformFnParams) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export class UpdateAppointmentDto {
  @IsOptional()
  @IsString()
  @Length(1, 64)
  doctorId?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  dateTime?: string;

  @IsOptional()
  @Transform(trimNullableText)
  @IsString()
  @MaxLength(APPOINTMENT_REASON_MAX_LENGTH)
  reason?: string | null;
}
