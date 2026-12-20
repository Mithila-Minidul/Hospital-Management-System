import { Transform } from 'class-transformer';
import type { TransformFnParams } from 'class-transformer';
import {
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
  EMPLOYEE_SORT_FIELDS,
  EMPLOYEE_STATUSES,
  type EmployeeSortField,
} from '../staff.constants';

function normalizeRole({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class EmployeeQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  departmentId?: string;

  @IsOptional()
  @Transform(normalizeRole)
  @IsString()
  @MaxLength(50)
  role?: string;

  @IsOptional()
  @IsIn(EMPLOYEE_STATUSES)
  status?: string;

  @IsOptional()
  @IsIn(EMPLOYEE_SORT_FIELDS)
  sortBy: EmployeeSortField = 'name';

  @IsIn(['asc', 'desc'])
  sortOrder: SortOrder = 'asc';
}
