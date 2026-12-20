import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import {
  PaginationQueryDto,
  type SortOrder,
} from '../../common/dto/pagination-query.dto';
import {
  APPOINTMENT_DATE_PATTERN,
  APPOINTMENT_SORT_FIELDS,
  APPOINTMENT_STATUSES,
  type AppointmentSortField,
} from '../appointments.constants';

export class AppointmentQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  doctorId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  departmentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  patientId?: string;

  @IsOptional()
  @IsIn(APPOINTMENT_STATUSES)
  status?: string;

  @IsOptional()
  @Matches(APPOINTMENT_DATE_PATTERN, {
    message: 'Date must use the YYYY-MM-DD format',
  })
  date?: string;

  @IsOptional()
  @Matches(APPOINTMENT_DATE_PATTERN, {
    message: 'from must use the YYYY-MM-DD format',
  })
  from?: string;

  @IsOptional()
  @Matches(APPOINTMENT_DATE_PATTERN, {
    message: 'to must use the YYYY-MM-DD format',
  })
  to?: string;

  @IsOptional()
  @IsIn(APPOINTMENT_SORT_FIELDS)
  sortBy: AppointmentSortField = 'dateTime';

  @IsIn(['asc', 'desc'])
  sortOrder: SortOrder = 'desc';
}
