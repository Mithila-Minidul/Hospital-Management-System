import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  ADMISSION_STATUSES,
  type AdmissionStatus,
} from '../admissions.constants';

export class AdmissionQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(ADMISSION_STATUSES)
  status?: AdmissionStatus;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  wardId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  patientId?: string;
}
