import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import {
  PaginationQueryDto,
  type SortOrder,
} from '../../common/dto/pagination-query.dto';
import {
  RECORD_DATE_PATTERN,
  RECORD_SORT_FIELDS,
  RECORD_STATUSES,
  type RecordSortField,
} from '../records.constants';

export class RecordQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  patientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  doctorId?: string;

  @IsOptional()
  @IsIn(RECORD_STATUSES)
  status?: string;

  @IsOptional()
  @Matches(RECORD_DATE_PATTERN, {
    message: 'From date must use the YYYY-MM-DD format',
  })
  from?: string;

  @IsOptional()
  @Matches(RECORD_DATE_PATTERN, {
    message: 'To date must use the YYYY-MM-DD format',
  })
  to?: string;

  @IsOptional()
  @IsIn(RECORD_SORT_FIELDS)
  sortBy: RecordSortField = 'createdAt';

  @IsIn(['asc', 'desc'])
  sortOrder: SortOrder = 'desc';
}
