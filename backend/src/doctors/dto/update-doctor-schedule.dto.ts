import { Transform, Type } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { DOCTOR_SCHEDULE_TIME_PATTERN } from '../doctors.constants';

function trimOptionalText({ value }: TransformFnParams) {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export class UpdateDoctorScheduleDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(7)
  dayOfWeek?: number;

  @IsOptional()
  @IsString()
  @Matches(DOCTOR_SCHEDULE_TIME_PATTERN, {
    message: 'Start time must use HH:mm format',
  })
  startTime?: string;

  @IsOptional()
  @IsString()
  @Matches(DOCTOR_SCHEDULE_TIME_PATTERN, {
    message: 'End time must use HH:mm format',
  })
  endTime?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(120)
  slotMinutes?: number;

  @IsOptional()
  @Transform(trimOptionalText)
  @IsString()
  @MaxLength(60)
  room?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
