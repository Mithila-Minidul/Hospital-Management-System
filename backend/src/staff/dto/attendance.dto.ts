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
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ATTENDANCE_STATUSES } from '../staff.constants';

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function trimText({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateAttendanceDto {
  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  employeeId!: string;

  @Matches(DATE_KEY_PATTERN, { message: 'Date must be YYYY-MM-DD' })
  date!: string;

  @IsDateString({ strict: true })
  clockIn!: string;

  @IsOptional()
  @IsDateString({ strict: true })
  clockOut?: string;

  @IsOptional()
  @IsIn(ATTENDANCE_STATUSES, { message: 'Select a valid attendance status' })
  status?: string;
}

export class UpdateAttendanceDto {
  @IsOptional()
  @Matches(DATE_KEY_PATTERN, { message: 'Date must be YYYY-MM-DD' })
  date?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  clockIn?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  clockOut?: string;

  @IsOptional()
  @IsIn(ATTENDANCE_STATUSES, { message: 'Select a valid attendance status' })
  status?: string;
}

export class AttendanceQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(100)
  employeeId?: string;

  @IsOptional()
  @IsIn(ATTENDANCE_STATUSES)
  status?: string;

  @IsOptional()
  @Matches(DATE_KEY_PATTERN, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(DATE_KEY_PATTERN, { message: 'to must be YYYY-MM-DD' })
  to?: string;
}

export class AttendanceSummaryQueryDto {
  @IsOptional()
  @Matches(DATE_KEY_PATTERN, { message: 'date must be YYYY-MM-DD' })
  date?: string;
}
