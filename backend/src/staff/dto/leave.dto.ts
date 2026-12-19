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
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { LEAVE_STATUSES } from '../staff.constants';

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function trimText({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim() : value;
}

export class CreateOwnLeaveDto {
  @Matches(DATE_KEY_PATTERN, { message: 'Start date must be YYYY-MM-DD' })
  startDate!: string;

  @Matches(DATE_KEY_PATTERN, { message: 'End date must be YYYY-MM-DD' })
  endDate!: string;

  @Transform(trimText)
  @IsString()
  @Length(2, 500)
  reason!: string;
}

export class CreateLeaveDto extends CreateOwnLeaveDto {
  @Transform(trimText)
  @IsString()
  @Length(1, 100)
  employeeId!: string;

  @IsOptional()
  @IsIn(LEAVE_STATUSES, { message: 'Select a valid leave status' })
  status?: string;
}

export class UpdateLeaveDto {
  @IsOptional()
  @Matches(DATE_KEY_PATTERN, { message: 'Start date must be YYYY-MM-DD' })
  startDate?: string;

  @IsOptional()
  @Matches(DATE_KEY_PATTERN, { message: 'End date must be YYYY-MM-DD' })
  endDate?: string;

  @IsOptional()
  @Transform(trimText)
  @IsString()
  @Length(2, 500)
  reason?: string;

  @IsOptional()
  @IsIn(LEAVE_STATUSES, { message: 'Select a valid leave status' })
  status?: string;
}

export class LeaveQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(100)
  employeeId?: string;

  @IsOptional()
  @IsIn(LEAVE_STATUSES)
  status?: string;

  @IsOptional()
  @Matches(DATE_KEY_PATTERN, { message: 'from must be YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @Matches(DATE_KEY_PATTERN, { message: 'to must be YYYY-MM-DD' })
  to?: string;
}
