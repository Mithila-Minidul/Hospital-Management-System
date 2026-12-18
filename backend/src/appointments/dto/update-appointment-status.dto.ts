import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  APPOINTMENT_REASON_MAX_LENGTH,
  CLOSABLE_APPOINTMENT_STATUSES,
  type ClosableAppointmentStatus,
} from '../appointments.constants';

function trimOptionalText({ value }: TransformFnParams) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export class UpdateAppointmentStatusDto {
  @IsIn(CLOSABLE_APPOINTMENT_STATUSES)
  status!: ClosableAppointmentStatus;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(APPOINTMENT_REASON_MAX_LENGTH)
  reason?: string;
}
