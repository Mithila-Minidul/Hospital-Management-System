import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { Audit } from '../common/audit/audit.decorator';
import {
  AttendanceQueryDto,
  AttendanceSummaryQueryDto,
  CreateAttendanceDto,
  UpdateAttendanceDto,
} from './dto/attendance.dto';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { EmployeeQueryDto } from './dto/employee-query.dto';
import {
  CreateLeaveDto,
  CreateOwnLeaveDto,
  LeaveQueryDto,
  UpdateLeaveDto,
} from './dto/leave.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { StaffService } from './staff.service';

@Controller('staff')
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Get('me')
  @RequirePermissions('staff:self')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.staff.getMe(user);
  }

  @Get('me/attendance')
  @RequirePermissions('staff:self')
  findOwnAttendance(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AttendanceQueryDto,
  ) {
    return this.staff.findOwnAttendance(user, query);
  }

  @Post('me/attendance/clock-in')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('staff:self')
  @Audit('ATTENDANCE_CLOCKED_IN', 'Attendance')
  clockIn(@CurrentUser() user: AuthenticatedUser) {
    return this.staff.clockIn(user);
  }

  @Post('me/attendance/clock-out')
  @HttpCode(HttpStatus.OK)
  @RequirePermissions('staff:self')
  @Audit('ATTENDANCE_CLOCKED_OUT', 'Attendance')
  clockOut(@CurrentUser() user: AuthenticatedUser) {
    return this.staff.clockOut(user);
  }

  @Get('me/leaves')
  @RequirePermissions('staff:self')
  findOwnLeaves(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: LeaveQueryDto,
  ) {
    return this.staff.findOwnLeaves(user, query);
  }

  @Post('me/leaves')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermissions('staff:self')
  @Audit('LEAVE_REQUESTED', 'LeaveRecord')
  createOwnLeave(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOwnLeaveDto,
  ) {
    return this.staff.createOwnLeave(user, dto);
  }

  @Get('employees')
  @RequirePermissions('staff:read')
  findAllEmployees(@Query() query: EmployeeQueryDto) {
    return this.staff.findAllEmployees(query);
  }

  @Post('employees')
  @RequirePermissions('staff:manage')
  @Audit('EMPLOYEE_CREATED', 'Employee')
  createEmployee(@Body() dto: CreateEmployeeDto) {
    return this.staff.createEmployee(dto);
  }

  @Get('employees/:id')
  @RequirePermissions('staff:read')
  findOneEmployee(@Param('id') id: string) {
    return this.staff.findOneEmployee(id);
  }

  @Patch('employees/:id')
  @RequirePermissions('staff:manage')
  @Audit('EMPLOYEE_UPDATED', 'Employee')
  updateEmployee(@Param('id') id: string, @Body() dto: UpdateEmployeeDto) {
    return this.staff.updateEmployee(id, dto);
  }

  @Get('attendance')
  @RequirePermissions('staff:read')
  findAttendance(@Query() query: AttendanceQueryDto) {
    return this.staff.findAttendance(query);
  }

  @Get('attendance/summary')
  @RequirePermissions('staff:read')
  getAttendanceSummary(@Query() query: AttendanceSummaryQueryDto) {
    return this.staff.getAttendanceSummary(query.date);
  }

  @Post('attendance')
  @RequirePermissions('staff:manage')
  @Audit('ATTENDANCE_RECORDED', 'Attendance')
  createAttendance(@Body() dto: CreateAttendanceDto) {
    return this.staff.createAttendance(dto);
  }

  @Patch('attendance/:id')
  @RequirePermissions('staff:manage')
  @Audit('ATTENDANCE_UPDATED', 'Attendance')
  updateAttendance(
    @Param('id') id: string,
    @Body() dto: UpdateAttendanceDto,
  ) {
    return this.staff.updateAttendance(id, dto);
  }

  @Get('leaves')
  @RequirePermissions('staff:read')
  findLeaves(@Query() query: LeaveQueryDto) {
    return this.staff.findLeaves(query);
  }

  @Post('leaves')
  @RequirePermissions('staff:manage')
  @Audit('LEAVE_RECORDED', 'LeaveRecord')
  createLeave(@Body() dto: CreateLeaveDto) {
    return this.staff.createLeave(dto);
  }

  @Patch('leaves/:id')
  @RequirePermissions('staff:manage')
  @Audit('LEAVE_UPDATED', 'LeaveRecord')
  updateLeave(@Param('id') id: string, @Body() dto: UpdateLeaveDto) {
    return this.staff.updateLeave(id, dto);
  }
}
