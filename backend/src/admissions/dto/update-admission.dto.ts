import {
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  ADMISSION_DATE_PATTERN,
  ADMISSION_NOTES_MAX_LENGTH,
  ADMISSION_REASON_MAX_LENGTH,
} from '../admissions.constants';

export class UpdateAdmissionDto {
  @IsOptional()
  @IsString()
  @Length(1, 64)
  doctorId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(ADMISSION_REASON_MAX_LENGTH)
  reason?: string;

  @IsOptional()
  @IsString()
  @MaxLength(ADMISSION_NOTES_MAX_LENGTH)
  notes?: string;

  @IsOptional()
  @IsString()
  @Matches(ADMISSION_DATE_PATTERN, {
    message: 'Enter a valid expected discharge date',
  })
  expectedDischargeDate?: string | null;
}
