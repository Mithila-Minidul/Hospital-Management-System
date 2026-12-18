import { IsOptional, Matches } from 'class-validator';
import { APPOINTMENT_DATE_PATTERN } from '../appointments.constants';

export class AppointmentSummaryQueryDto {
  @IsOptional()
  @Matches(APPOINTMENT_DATE_PATTERN, {
    message: 'Date must use the YYYY-MM-DD format',
  })
  date?: string;
}
