import { IsOptional, IsString, MaxLength } from 'class-validator';
import { PRESCRIPTION_NOTES_MAX_LENGTH } from '../pharmacy.constants';

export class DispensePrescriptionDto {
  @IsOptional()
  @IsString()
  @MaxLength(PRESCRIPTION_NOTES_MAX_LENGTH)
  notes?: string;
}
