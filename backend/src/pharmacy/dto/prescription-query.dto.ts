import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  PRESCRIPTION_SORT_FIELDS,
  PRESCRIPTION_STATUSES,
  type PrescriptionSortField,
  type PrescriptionStatus,
} from '../pharmacy.constants';

export class PrescriptionQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(PRESCRIPTION_STATUSES)
  status?: PrescriptionStatus;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  patientId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  doctorId?: string;

  @IsOptional()
  @IsIn(PRESCRIPTION_SORT_FIELDS)
  declare sortBy?: PrescriptionSortField;
}
