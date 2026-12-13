import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  MEDICINE_CATEGORIES,
  MEDICINE_SORT_FIELDS,
  STOCK_FILTERS,
  type MedicineCategory,
  type MedicineSortField,
  type StockFilter,
} from '../pharmacy.constants';

export class MedicineQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(MEDICINE_CATEGORIES)
  category?: MedicineCategory;

  @IsOptional()
  @IsIn(STOCK_FILTERS)
  stockStatus?: StockFilter;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  supplier?: string;

  @IsOptional()
  @IsIn(MEDICINE_SORT_FIELDS)
  declare sortBy?: MedicineSortField;
}
