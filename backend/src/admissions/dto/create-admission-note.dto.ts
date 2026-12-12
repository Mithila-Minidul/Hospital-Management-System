import { IsString, MaxLength, MinLength } from 'class-validator';
import { ADMISSION_OBSERVATION_MAX_LENGTH } from '../admissions.constants';

export class CreateAdmissionNoteDto {
  @IsString()
  @MinLength(2)
  @MaxLength(ADMISSION_OBSERVATION_MAX_LENGTH)
  note!: string;
}
