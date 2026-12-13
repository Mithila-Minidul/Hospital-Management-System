import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { Audit } from '../common/audit/audit.decorator';
import { BillingService } from './billing.service';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { InvoiceQueryDto } from './dto/invoice-query.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';

@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get('summary')
  @RequirePermissions('billing:read')
  getSummary() {
    return this.billing.getSummary();
  }

  @Get('invoices')
  @RequirePermissions('billing:read')
  findAllInvoices(@Query() query: InvoiceQueryDto) {
    return this.billing.findAllInvoices(query);
  }

  @Get('invoices/:id')
  @RequirePermissions('billing:read')
  findOneInvoice(@Param('id') id: string) {
    return this.billing.findOneInvoice(id);
  }

  @Post('invoices')
  @RequirePermissions('billing:manage')
  @Audit('INVOICE_CREATED', 'Invoice')
  createInvoice(
    @Body() dto: CreateInvoiceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.billing.createInvoice(dto, user.id);
  }

  @Post('invoices/:id/payments')
  @RequirePermissions('billing:manage')
  @Audit('PAYMENT_RECORDED', 'Invoice')
  recordPayment(
    @Param('id') id: string,
    @Body() dto: RecordPaymentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.billing.recordPayment(id, dto, user.id);
  }

  @Patch('invoices/:id/cancel')
  @RequirePermissions('billing:manage')
  @Audit('INVOICE_CANCELLED', 'Invoice')
  cancelInvoice(@Param('id') id: string) {
    return this.billing.cancelInvoice(id);
  }
}
