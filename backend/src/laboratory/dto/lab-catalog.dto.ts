import { Type } from 'class-transformer';
import {
  IsBoolean,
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
  LAB_CATALOG_DESCRIPTION_MAX_LENGTH,
  LAB_CATALOG_NAME_MAX_LENGTH,
  LAB_CATALOG_TURNAROUND_MAX_HOURS,
  LAB_CATEGORIES,
  LAB_PRICE_MAX,
  LAB_REFERENCE_RANGE_MAX_LENGTH,
  LAB_SAMPLE_TYPES,
  type LabCategory,
  type LabSampleType,
} from '../laboratory.constants';

export class CreateLabCatalogDto {
  @IsString()
  @Length(2, LAB_CATALOG_NAME_MAX_LENGTH)
  name!: string;

  @IsIn(LAB_CATEGORIES)
  category!: LabCategory;

  @IsIn(LAB_SAMPLE_TYPES)
  sampleType!: LabSampleType;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(LAB_PRICE_MAX)
  price?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(LAB_CATALOG_TURNAROUND_MAX_HOURS)
  turnaroundHours?: number;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_REFERENCE_RANGE_MAX_LENGTH)
  referenceRange?: string;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_CATALOG_DESCRIPTION_MAX_LENGTH)
  description?: string;
}

export class UpdateLabCatalogDto {
  @IsOptional()
  @IsString()
  @Length(2, LAB_CATALOG_NAME_MAX_LENGTH)
  name?: string;

  @IsOptional()
  @IsIn(LAB_CATEGORIES)
  category?: LabCategory;

  @IsOptional()
  @IsIn(LAB_SAMPLE_TYPES)
  sampleType?: LabSampleType;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(LAB_PRICE_MAX)
  price?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(LAB_CATALOG_TURNAROUND_MAX_HOURS)
  turnaroundHours?: number;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_REFERENCE_RANGE_MAX_LENGTH)
  referenceRange?: string;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_CATALOG_DESCRIPTION_MAX_LENGTH)
  description?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
