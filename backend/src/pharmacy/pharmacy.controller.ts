import {
  Body,
  Controller,
  Delete,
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
import { PharmacyService } from './pharmacy.service';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { CancelPrescriptionDto } from './dto/cancel-prescription.dto';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { DispensePrescriptionDto } from './dto/dispense-prescription.dto';
import { MedicineQueryDto } from './dto/medicine-query.dto';
import { PrescriptionQueryDto } from './dto/prescription-query.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';

@Controller('pharmacy')
export class PharmacyController {
  constructor(private readonly pharmacy: PharmacyService) {}

  @Get('summary')
  @RequirePermissions('pharmacy:read')
  getSummary() {
    return this.pharmacy.getSummary();
  }

  @Get('worklist')
  @RequirePermissions('pharmacy:read')
  getWorklist() {
    return this.pharmacy.getWorklist();
  }

  @Get('medicines')
  @RequirePermissions('pharmacy:read')
  findAllMedicines(@Query() query: MedicineQueryDto) {
    return this.pharmacy.findAllMedicines(query);
  }

  @Post('medicines')
  @RequirePermissions('pharmacy:manage')
  @Audit('MEDICINE_CREATED', 'Medicine')
  createMedicine(
    @Body() dto: CreateMedicineDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pharmacy.createMedicine(dto, user.id);
  }

  @Get('medicines/:id')
  @RequirePermissions('pharmacy:read')
  findOneMedicine(@Param('id') id: string) {
    return this.pharmacy.findOneMedicine(id);
  }

  @Patch('medicines/:id')
  @RequirePermissions('pharmacy:manage')
  @Audit('MEDICINE_UPDATED', 'Medicine')
  updateMedicine(@Param('id') id: string, @Body() dto: UpdateMedicineDto) {
    return this.pharmacy.updateMedicine(id, dto);
  }

  @Delete('medicines/:id')
  @RequirePermissions('pharmacy:manage')
  @Audit('MEDICINE_DELETED', 'Medicine')
  removeMedicine(@Param('id') id: string) {
    return this.pharmacy.removeMedicine(id);
  }

  @Post('medicines/:id/stock')
  @RequirePermissions('pharmacy:manage')
  @Audit('STOCK_ADJUSTED', 'Medicine')
  adjustStock(
    @Param('id') id: string,
    @Body() dto: AdjustStockDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pharmacy.adjustStock(id, dto, user.id);
  }

  @Get('prescriptions')
  @RequirePermissions('pharmacy:read')
  findAllPrescriptions(@Query() query: PrescriptionQueryDto) {
    return this.pharmacy.findAllPrescriptions(query);
  }

  @Get('prescriptions/:id')
  @RequirePermissions('pharmacy:read')
  findOnePrescription(@Param('id') id: string) {
    return this.pharmacy.findOnePrescription(id);
  }

  @Post('prescriptions/:id/dispense')
  @RequirePermissions('pharmacy:dispense')
  @Audit('PRESCRIPTION_DISPENSED', 'Prescription')
  dispensePrescription(
    @Param('id') id: string,
    @Body() dto: DispensePrescriptionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.pharmacy.dispensePrescription(id, dto, user.id);
  }

  @Post('prescriptions/:id/cancel')
  @RequirePermissions('pharmacy:dispense')
  @Audit('PRESCRIPTION_CANCELLED', 'Prescription')
  cancelPrescription(
    @Param('id') id: string,
    @Body() dto: CancelPrescriptionDto,
  ) {
    return this.pharmacy.cancelPrescription(id, dto);
  }
}
