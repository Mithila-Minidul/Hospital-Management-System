import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  LAB_NOTES_MAX_LENGTH,
  LAB_SAMPLE_TYPES,
  type LabSampleType,
} from '../laboratory.constants';

export class CollectLabTestDto {
  @IsOptional()
  @IsIn(LAB_SAMPLE_TYPES)
  sampleType?: LabSampleType;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_NOTES_MAX_LENGTH)
  notes?: string;
}
