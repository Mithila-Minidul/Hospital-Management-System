import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  PaginationQueryDto,
  type SortOrder,
} from '../../common/dto/pagination-query.dto';
import {
  DOCTOR_SORT_FIELDS,
  DOCTOR_STATUSES,
  type DoctorSortField,
} from '../doctors.constants';

function toBoolean({ value }: TransformFnParams) {
  if (value === 'true' || value === true) return true;
  if (value === 'false' || value === false) return false;
  return value;
}

export class DoctorQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  departmentId?: string;

  @IsOptional()
  @IsIn(DOCTOR_STATUSES)
  status?: string;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  withSchedules?: boolean;

  @IsOptional()
  @IsIn(DOCTOR_SORT_FIELDS)
  sortBy: DoctorSortField = 'name';

  @IsIn(['asc', 'desc'])
  sortOrder: SortOrder = 'asc';
}
