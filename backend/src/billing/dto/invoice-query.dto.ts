import { IsIn, IsOptional, IsString, Length } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  INVOICE_STATUSES,
  type InvoiceStatus,
} from '../billing.constants';

export class InvoiceQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(INVOICE_STATUSES)
  status?: InvoiceStatus;

  @IsOptional()
  @IsString()
  @Length(1, 64)
  patientId?: string;
}
