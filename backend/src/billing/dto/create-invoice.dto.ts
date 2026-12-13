import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  INVOICE_CATEGORIES,
  INVOICE_DESCRIPTION_MAX_LENGTH,
  INVOICE_ITEM_MAX,
  MONEY_MAX,
  type InvoiceCategory,
} from '../billing.constants';

export class InvoiceItemDto {
  @IsString()
  @Length(2, INVOICE_DESCRIPTION_MAX_LENGTH)
  description!: string;

  @IsOptional()
  @IsIn(INVOICE_CATEGORIES)
  category?: InvoiceCategory;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  quantity?: number;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MONEY_MAX)
  unitPrice!: number;
}

export class InvoiceSourcesDto {
  @IsOptional()
  @IsString()
  @Length(1, 64)
  appointmentId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  labOrderId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  prescriptionId?: string;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  admissionId?: string;
}

export class CreateInvoiceDto {
  @IsString()
  @Length(1, 64)
  patientId!: string;

  @IsOptional()
  @ArrayMaxSize(INVOICE_ITEM_MAX)
  @ValidateNested({ each: true })
  @Type(() => InvoiceItemDto)
  items?: InvoiceItemDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => InvoiceSourcesDto)
  sources?: InvoiceSourcesDto;
}
