import {
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import {
  ADMISSION_NOTES_MAX_LENGTH,
  ADMISSION_SUMMARY_MAX_LENGTH,
} from '../admissions.constants';

export class DischargeAdmissionDto {
  @IsOptional()
  @IsDateString({ strict: true })
  dischargeDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(ADMISSION_SUMMARY_MAX_LENGTH)
  dischargeSummary?: string;

  @IsOptional()
  @IsString()
  @MaxLength(ADMISSION_NOTES_MAX_LENGTH)
  notes?: string;
}
