import { Type } from 'class-transformer';
import {
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  NotEquals,
} from 'class-validator';
import {
  MEDICINE_STOCK_MAX,
  STOCK_REASON_MAX_LENGTH,
} from '../pharmacy.constants';

export class AdjustStockDto {
  @Type(() => Number)
  @IsInt()
  @Min(-MEDICINE_STOCK_MAX)
  @Max(MEDICINE_STOCK_MAX)
  @NotEquals(0)
  quantity!: number;

  @IsString()
  @MinLength(2)
  @MaxLength(STOCK_REASON_MAX_LENGTH)
  reason!: string;
}
