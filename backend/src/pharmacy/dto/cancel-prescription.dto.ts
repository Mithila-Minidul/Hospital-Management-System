import { IsString, MaxLength, MinLength } from 'class-validator';
import { PRESCRIPTION_CANCEL_REASON_MAX_LENGTH } from '../pharmacy.constants';

export class CancelPrescriptionDto {
  @IsString()
  @MinLength(2)
  @MaxLength(PRESCRIPTION_CANCEL_REASON_MAX_LENGTH)
  reason!: string;
}
