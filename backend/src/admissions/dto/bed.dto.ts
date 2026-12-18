import {
  IsBoolean,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import {
  BED_LABEL_MAX_LENGTH,
  BED_NOTES_MAX_LENGTH,
} from '../admissions.constants';

export class CreateBedDto {
  @IsString()
  @Length(1, BED_LABEL_MAX_LENGTH)
  label!: string;

  @IsOptional()
  @IsString()
  @MaxLength(BED_NOTES_MAX_LENGTH)
  notes?: string;
}

export class UpdateBedDto {
  @IsOptional()
  @IsString()
  @Length(1, BED_LABEL_MAX_LENGTH)
  label?: string;

  @IsOptional()
  @IsString()
  @MaxLength(BED_NOTES_MAX_LENGTH)
  notes?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
