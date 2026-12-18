import { IsString, MaxLength, MinLength } from 'class-validator';
import { LAB_CANCEL_REASON_MAX_LENGTH } from '../laboratory.constants';

export class CancelLabTestDto {
  @IsString()
  @MinLength(2)
  @MaxLength(LAB_CANCEL_REASON_MAX_LENGTH)
  reason!: string;
}
