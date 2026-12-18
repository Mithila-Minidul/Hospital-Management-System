import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  MEDICINE_CATEGORIES,
  MEDICINE_DESCRIPTION_MAX_LENGTH,
  MEDICINE_FORMS,
  MEDICINE_NAME_MAX_LENGTH,
  MEDICINE_PRICE_MAX,
  MEDICINE_STOCK_MAX,
  MEDICINE_STRENGTH_MAX_LENGTH,
  MEDICINE_SUPPLIER_MAX_LENGTH,
  MEDICINE_BATCH_MAX_LENGTH,
  MEDICINE_LOCATION_MAX_LENGTH,
  MEDICINE_UNITS,
  type MedicineCategory,
  type MedicineForm,
  type MedicineUnit,
} from '../pharmacy.constants';

export class CreateMedicineDto {
  @IsString()
  @Length(2, MEDICINE_NAME_MAX_LENGTH)
  name!: string;

  @IsIn(MEDICINE_CATEGORIES)
  category!: MedicineCategory;

  @IsIn(MEDICINE_FORMS)
  form!: MedicineForm;

  @IsOptional()
  @IsString()
  @MaxLength(MEDICINE_STRENGTH_MAX_LENGTH)
  strength?: string;

  @IsIn(MEDICINE_UNITS)
  unit!: MedicineUnit;

  @IsOptional()
  @IsString()
  @MaxLength(MEDICINE_BATCH_MAX_LENGTH)
  batchNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MEDICINE_SUPPLIER_MAX_LENGTH)
  supplier?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MEDICINE_LOCATION_MAX_LENGTH)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MEDICINE_DESCRIPTION_MAX_LENGTH)
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(MEDICINE_STOCK_MAX)
  stockQuantity?: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MEDICINE_PRICE_MAX)
  price!: number;

  @IsDateString({ strict: true })
  expiryDate!: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
