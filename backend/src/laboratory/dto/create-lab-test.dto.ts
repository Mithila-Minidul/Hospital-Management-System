import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsString, Length, Max, MaxLength, Min } from 'class-validator';
import {
  LAB_CATEGORIES,
  LAB_NOTES_MAX_LENGTH,
  LAB_PRICE_MAX,
  LAB_PRIORITIES,
  LAB_REFERENCE_RANGE_MAX_LENGTH,
  LAB_SAMPLE_TYPES,
  LAB_TEST_NAME_MAX_LENGTH,
  type LabCategory,
  type LabPriority,
  type LabSampleType,
} from '../laboratory.constants';

export class CreateLabTestDto {
  @IsString()
  @Length(1, 64)
  patientId!: string;

  @IsString()
  @Length(1, 64)
  doctorId!: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  catalogId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_TEST_NAME_MAX_LENGTH)
  testName?: string;

  @IsOptional()
  @IsIn(LAB_CATEGORIES)
  category?: LabCategory;

  @IsOptional()
  @IsIn(LAB_SAMPLE_TYPES)
  sampleType?: LabSampleType;

  @IsOptional()
  @IsIn(LAB_PRIORITIES)
  priority?: LabPriority;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_NOTES_MAX_LENGTH)
  notes?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(LAB_PRICE_MAX)
  price?: number;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_REFERENCE_RANGE_MAX_LENGTH)
  referenceRange?: string;
}
