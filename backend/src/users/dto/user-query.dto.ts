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

export const USER_STATUSES = ['PENDING', 'ACTIVE', 'SUSPENDED'] as const;
export const USER_SORT_FIELDS = [
  'createdAt',
  'email',
  'firstName',
  'status',
] as const;

export type UserStatus = (typeof USER_STATUSES)[number];
export type UserSortField = (typeof USER_SORT_FIELDS)[number];

function normalizeRole({ value }: TransformFnParams) {
  return typeof value === 'string' ? value.trim().toUpperCase() : value;
}

export class UserQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(normalizeRole)
  @IsString()
  @MaxLength(50)
  role?: string;

  @IsOptional()
  @IsIn(USER_STATUSES)
  status?: UserStatus;

  @IsOptional()
  @IsIn(USER_SORT_FIELDS)
  sortBy: UserSortField = 'createdAt';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder: SortOrder = 'desc';
}
