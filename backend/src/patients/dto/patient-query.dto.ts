import { IsIn, IsOptional } from 'class-validator';
import {
  PaginationQueryDto,
  type SortOrder,
} from '../../common/dto/pagination-query.dto';
import {
  PATIENT_GENDERS,
  PATIENT_SORT_FIELDS,
  type PatientSortField,
} from '../patients.constants';

export class PatientQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(PATIENT_GENDERS)
  gender?: string;

  @IsOptional()
  @IsIn(PATIENT_SORT_FIELDS)
  sortBy: PatientSortField = 'createdAt';

  @IsIn(['asc', 'desc'])
  sortOrder: SortOrder = 'desc';
}
