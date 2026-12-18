import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  LAB_CATEGORIES,
  LAB_PRIORITIES,
  LAB_SORT_FIELDS,
  LAB_STATUSES,
  type LabCategory,
  type LabPriority,
  type LabSortField,
  type LabStatus,
} from '../laboratory.constants';

export class LabTestQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(LAB_STATUSES)
  status?: LabStatus;

  @IsOptional()
  @IsIn(LAB_PRIORITIES)
  priority?: LabPriority;

  @IsOptional()
  @IsIn(LAB_CATEGORIES)
  category?: LabCategory;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  patientId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  doctorId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  catalogId?: string;

  @IsOptional()
  @IsIn(LAB_SORT_FIELDS)
  declare sortBy?: LabSortField;
}
