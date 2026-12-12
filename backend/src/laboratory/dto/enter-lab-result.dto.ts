import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import {
  LAB_NOTES_MAX_LENGTH,
  LAB_REFERENCE_RANGE_MAX_LENGTH,
  LAB_RESULT_DATA_MAX_LENGTH,
  LAB_RESULT_SUMMARY_MAX_LENGTH,
} from '../laboratory.constants';

export class EnterLabResultDto {
  @IsString()
  @MinLength(1)
  @MaxLength(LAB_RESULT_SUMMARY_MAX_LENGTH)
  resultSummary!: string;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_RESULT_DATA_MAX_LENGTH)
  resultData?: string;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_REFERENCE_RANGE_MAX_LENGTH)
  referenceRange?: string;

  @IsOptional()
  @IsString()
  @MaxLength(LAB_NOTES_MAX_LENGTH)
  notes?: string;
}
