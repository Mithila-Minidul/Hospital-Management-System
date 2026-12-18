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
import { LaboratoryService } from './laboratory.service';
import { CancelLabTestDto } from './dto/cancel-lab-test.dto';
import { CollectLabTestDto } from './dto/collect-lab-test.dto';
import { CreateLabCatalogDto, UpdateLabCatalogDto } from './dto/lab-catalog.dto';
import { CreateLabTestDto } from './dto/create-lab-test.dto';
import { EnterLabResultDto } from './dto/enter-lab-result.dto';
import { LabTestQueryDto } from './dto/lab-test-query.dto';
import { UpdateLabTestDto } from './dto/update-lab-test.dto';

@Controller('laboratory')
export class LaboratoryController {
  constructor(private readonly laboratory: LaboratoryService) {}

  @Get()
  @RequirePermissions('lab:read')
  findAll(@Query() query: LabTestQueryDto) {
    return this.laboratory.findAll(query);
  }

  @Get('summary')
  @RequirePermissions('lab:read')
  getSummary() {
    return this.laboratory.getSummary();
  }

  @Get('worklist')
  @RequirePermissions('lab:read')
  getWorklist() {
    return this.laboratory.getWorklist();
  }

  @Get('catalog')
  @RequirePermissions('lab:read')
  listCatalog() {
    return this.laboratory.listCatalog();
  }

  @Post('catalog')
  @RequirePermissions('lab:configure')
  @Audit('LAB_CATALOG_CREATED', 'LabTestCatalog')
  createCatalog(@Body() dto: CreateLabCatalogDto) {
    return this.laboratory.createCatalog(dto);
  }

  @Patch('catalog/:id')
  @RequirePermissions('lab:configure')
  @Audit('LAB_CATALOG_UPDATED', 'LabTestCatalog')
  updateCatalog(@Param('id') id: string, @Body() dto: UpdateLabCatalogDto) {
    return this.laboratory.updateCatalog(id, dto);
  }

  @Delete('catalog/:id')
  @RequirePermissions('lab:configure')
  @Audit('LAB_CATALOG_DELETED', 'LabTestCatalog')
  removeCatalog(@Param('id') id: string) {
    return this.laboratory.removeCatalog(id);
  }

  @Get(':id')
  @RequirePermissions('lab:read')
  findOne(@Param('id') id: string) {
    return this.laboratory.findOne(id);
  }

  @Post()
  @RequirePermissions('lab:request')
  @Audit('LAB_TEST_REQUESTED', 'LabTest')
  create(@Body() dto: CreateLabTestDto) {
    return this.laboratory.create(dto);
  }

  @Patch(':id')
  @RequirePermissions('lab:manage')
  @Audit('LAB_TEST_UPDATED', 'LabTest')
  update(@Param('id') id: string, @Body() dto: UpdateLabTestDto) {
    return this.laboratory.update(id, dto);
  }

  @Post(':id/collect')
  @RequirePermissions('lab:manage')
  @Audit('LAB_SAMPLE_COLLECTED', 'LabTest')
  collect(@Param('id') id: string, @Body() dto: CollectLabTestDto) {
    return this.laboratory.collect(id, dto);
  }

  @Post(':id/process')
  @RequirePermissions('lab:manage')
  @Audit('LAB_ANALYSIS_STARTED', 'LabTest')
  startProcessing(@Param('id') id: string) {
    return this.laboratory.startProcessing(id);
  }

  @Post(':id/result')
  @RequirePermissions('lab:manage')
  @Audit('LAB_RESULT_ENTERED', 'LabTest')
  enterResult(@Param('id') id: string, @Body() dto: EnterLabResultDto) {
    return this.laboratory.enterResult(id, dto);
  }

  @Post(':id/verify')
  @RequirePermissions('lab:manage')
  @Audit('LAB_RESULT_VERIFIED', 'LabTest')
  verify(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.laboratory.verify(id, user.id);
  }

  @Post(':id/cancel')
  @RequirePermissions('lab:manage')
  @Audit('LAB_TEST_CANCELLED', 'LabTest')
  cancel(@Param('id') id: string, @Body() dto: CancelLabTestDto) {
    return this.laboratory.cancel(id, dto);
  }
}
