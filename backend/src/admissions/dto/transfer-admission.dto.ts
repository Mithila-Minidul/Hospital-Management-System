import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { ADMISSION_REASON_MAX_LENGTH } from '../admissions.constants';

export class TransferAdmissionDto {
  @IsString()
  @Length(1, 64)
  wardId!: string;

  @IsString()
  @Length(1, 64)
  bedId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(ADMISSION_REASON_MAX_LENGTH)
  reason?: string;
}
