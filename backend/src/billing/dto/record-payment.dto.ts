import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  MONEY_MAX,
  PAYMENT_METHODS,
  PAYMENT_REFERENCE_MAX_LENGTH,
  type PaymentMethod,
} from '../billing.constants';

export class RecordPaymentDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(MONEY_MAX)
  amount!: number;

  @IsIn(PAYMENT_METHODS)
  paymentMethod!: PaymentMethod;

  @IsOptional()
  @IsString()
  @MaxLength(PAYMENT_REFERENCE_MAX_LENGTH)
  reference?: string;
}
