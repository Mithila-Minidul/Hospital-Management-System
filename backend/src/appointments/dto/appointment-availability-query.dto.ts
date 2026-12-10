import { IsString, Length, Matches } from 'class-validator';
import { APPOINTMENT_DATE_PATTERN } from '../appointments.constants';

export class AppointmentAvailabilityQueryDto {
  @IsString()
  @Length(1, 64)
  doctorId!: string;

  @Matches(APPOINTMENT_DATE_PATTERN, {
    message: 'Date must use the YYYY-MM-DD format',
  })
  date!: string;
}
