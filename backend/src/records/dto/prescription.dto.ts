import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  PRESCRIPTION_DOSAGE_MAX_LENGTH,
  PRESCRIPTION_ITEM_QUANTITY_MAX,
  PRESCRIPTION_MAX_ITEMS,
  PRESCRIPTION_NOTES_MAX_LENGTH,
} from '../records.constants';

export class PrescriptionItemDto {
  @IsString()
  @Length(1, 64)
  medicineId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PRESCRIPTION_ITEM_QUANTITY_MAX)
  quantity!: number;

  @IsString()
  @Length(1, PRESCRIPTION_DOSAGE_MAX_LENGTH)
  dosage!: string;
}

export class CreatePrescriptionDto {
  @IsOptional()
  @IsString()
  @MaxLength(PRESCRIPTION_NOTES_MAX_LENGTH)
  notes?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(PRESCRIPTION_MAX_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => PrescriptionItemDto)
  items!: PrescriptionItemDto[];
}
