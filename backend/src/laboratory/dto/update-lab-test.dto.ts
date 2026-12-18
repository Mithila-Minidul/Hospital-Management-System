import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import {
  LAB_NOTES_MAX_LENGTH,
  LAB_PRIORITIES,
  LAB_REFERENCE_RANGE_MAX_LENGTH,
  LAB_SAMPLE_TYPES,
  type LabPriority,
  type LabSampleType,
} from '../laboratory.constants';

export class UpdateLabTestDto {
  @IsOptional()
  @IsString()
  @Length(1, 64)
  doctorId?: string;

  @IsOptional()
  @IsIn(LAB_PRIORITIES)
  priority?: LabPriority;

  @IsOptional()
  @IsIn(LAB_SAMPLE_TYPES)
  sampleType?: LabSampleType;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_NOTES_MAX_LENGTH)
  notes?: string;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_REFERENCE_RANGE_MAX_LENGTH)
  referenceRange?: string;
}
