import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { formatDoctorName } from '../common/format/person-name';
import {
  buildPaginatedResult,
  getPagination,
} from '../common/pagination/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  APPOINTMENT_DAY_NAMES,
  APPOINTMENT_STATUS_LABELS,
  APPOINTMENT_STATUSES,
  OPEN_APPOINTMENT_STATUS,
  type AppointmentSortField,
} from './appointments.constants';
import type { AppointmentAvailabilityQueryDto } from './dto/appointment-availability-query.dto';
import type { AppointmentQueryDto } from './dto/appointment-query.dto';
import type { CreateAppointmentDto } from './dto/create-appointment.dto';
import type { UpdateAppointmentDto } from './dto/update-appointment.dto';
import type { UpdateAppointmentStatusDto } from './dto/update-appointment-status.dto';

const appointmentSelect = {
  id: true,
  patientId: true,
  doctorId: true,
  dateTime: true,
  durationMinutes: true,
  status: true,
  reason: true,
  room: true,
  cancellationReason: true,
  cancelledAt: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
  patient: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      dateOfBirth: true,
      gender: true,
      phone: true,
      photoUrl: true,
    },
  },
  doctor: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      specialization: true,
      phone: true,
      user: { select: { email: true, status: true, avatarUrl: true } },
      department: { select: { id: true, name: true } },
    },
  },
  medicalRecord: { select: { id: true } },
} satisfies Prisma.AppointmentSelect;

const availabilityScheduleSelect = {
  id: true,
  dayOfWeek: true,
  startTime: true,
  endTime: true,
  slotMinutes: true,
  room: true,
} satisfies Prisma.DoctorScheduleSelect;

type AppointmentRecord = Prisma.AppointmentGetPayload<{
  select: typeof appointmentSelect;
}>;

type AvailabilitySchedule = Prisma.DoctorScheduleGetPayload<{
  select: typeof availabilityScheduleSelect;
}>;

type BookingSlot = {
  doctorId: string;
  patientId: string;
  start: Date;
  excludeAppointmentId?: string;
};

@Injectable()
export class AppointmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: AppointmentQueryDto) {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.AppointmentWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.doctorId) where.doctorId = query.doctorId;
    if (query.patientId) where.patientId = query.patientId;
    if (query.departmentId) {
      where.doctor = { departmentId: query.departmentId };
    }

    if (query.date) {
      const dayStart = parseDateKey(query.date);
      where.dateTime = { gte: dayStart, lt: addDays(dayStart, 1) };
    } else if (query.from || query.to) {
      const from = query.from ? parseDateKey(query.from) : null;
      const to = query.to ? parseDateKey(query.to) : null;

      if (from && to && from.getTime() > to.getTime()) {
        throw new BadRequestException('from must be on or before to');
      }

      const range: Prisma.DateTimeFilter = {};
      if (from) range.gte = from;
      if (to) range.lt = addDays(to, 1);
      where.dateTime = range;
    }

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { patient: { firstName: { contains: term, mode: 'insensitive' } } },
          { patient: { lastName: { contains: term, mode: 'insensitive' } } },
          { patient: { phone: { contains: term } } },
          { doctor: { firstName: { contains: term, mode: 'insensitive' } } },
          { doctor: { lastName: { contains: term, mode: 'insensitive' } } },
          { reason: { contains: term, mode: 'insensitive' } },
        ],
      }));
    }

    const sortBy: AppointmentSortField =
      query.sortBy === 'createdAt' ? 'createdAt' : 'dateTime';
    const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
    const orderBy: Prisma.AppointmentOrderByWithRelationInput[] =
      sortBy === 'createdAt'
        ? [{ createdAt: sortOrder }, { dateTime: 'desc' }]
        : [{ dateTime: sortOrder }, { createdAt: 'desc' }];

    const [total, appointments] = await Promise.all([
      this.prisma.appointment.count({ where }),
      this.prisma.appointment.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: appointmentSelect,
      }),
    ]);

    return buildPaginatedResult(
      appointments.map((appointment) =>
        this.serializeAppointment(appointment),
      ),
      total,
      pagination,
    );
  }

  async findOne(id: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      select: appointmentSelect,
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    return this.serializeAppointment(appointment);
  }

  async create(dto: CreateAppointmentDto) {
    const [patient, doctor] = await Promise.all([
      this.prisma.patient.findUnique({
        where: { id: dto.patientId },
        select: { id: true },
      }),
      this.prisma.doctor.findUnique({
        where: { id: dto.doctorId },
        select: { id: true, user: { select: { status: true } } },
      }),
    ]);

    if (!patient) {
      throw new BadRequestException('Select a valid patient');
    }

    if (!doctor) {
      throw new BadRequestException('Select a valid doctor');
    }

    if (doctor.user.status !== 'ACTIVE') {
      throw new BadRequestException(
        'This doctor is not accepting new appointments',
      );
    }

    const start = parseDateTime(dto.dateTime);
    const slot = await this.resolveBookingSlot({
      doctorId: doctor.id,
      patientId: patient.id,
      start,
    });

    const appointment = await this.prisma.appointment.create({
      data: {
        patientId: patient.id,
        doctorId: doctor.id,
        dateTime: start,
        durationMinutes: slot.durationMinutes,
        room: slot.schedule.room,
        status: OPEN_APPOINTMENT_STATUS,
        reason: dto.reason?.trim() || null,
      },
      select: appointmentSelect,
    });

    return this.serializeAppointment(appointment);
  }

  async reschedule(id: string, dto: UpdateAppointmentDto) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id },
      select: {
        id: true,
        patientId: true,
        doctorId: true,
        dateTime: true,
        status: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Appointment not found');
    }

    if (existing.status !== OPEN_APPOINTMENT_STATUS) {
      throw new BadRequestException(
        'Only scheduled appointments can be rescheduled',
      );
    }

    if (
      dto.doctorId === undefined &&
      dto.dateTime === undefined &&
      dto.reason === undefined
    ) {
      throw new BadRequestException('No appointment changes were supplied');
    }

    const data: Prisma.AppointmentUpdateInput = {};

    if (dto.doctorId !== undefined || dto.dateTime !== undefined) {
      const doctorId = dto.doctorId ?? existing.doctorId;
      const start =
        dto.dateTime !== undefined
          ? parseDateTime(dto.dateTime)
          : existing.dateTime;

      const doctor = await this.prisma.doctor.findUnique({
        where: { id: doctorId },
        select: { id: true, user: { select: { status: true } } },
      });

      if (!doctor) {
        throw new BadRequestException('Select a valid doctor');
      }

      if (doctor.user.status !== 'ACTIVE') {
        throw new BadRequestException(
          'This doctor is not accepting new appointments',
        );
      }

      const slot = await this.resolveBookingSlot({
        doctorId: doctor.id,
        patientId: existing.patientId,
        start,
        excludeAppointmentId: existing.id,
      });

      data.doctor = { connect: { id: doctor.id } };
      data.dateTime = start;
      data.durationMinutes = slot.durationMinutes;
      data.room = slot.schedule.room;
    }

    if (dto.reason !== undefined) {
      data.reason = dto.reason?.trim() || null;
    }

    const appointment = await this.prisma.appointment.update({
      where: { id },
      data,
      select: appointmentSelect,
    });

    return this.serializeAppointment(appointment);
  }

  async updateStatus(id: string, dto: UpdateAppointmentStatusDto) {
    const existing = await this.prisma.appointment.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new NotFoundException('Appointment not found');
    }

    if (existing.status === dto.status) {
      throw new BadRequestException(
        `This appointment is already marked ${APPOINTMENT_STATUS_LABELS[dto.status].toLowerCase()}`,
      );
    }

    if (existing.status !== OPEN_APPOINTMENT_STATUS) {
      throw new BadRequestException(
        'This appointment is already closed and cannot be changed',
      );
    }

    const data: Prisma.AppointmentUpdateInput = { status: dto.status };

    if (dto.status === 'CANCELLED') {
      data.cancelledAt = new Date();
      data.cancellationReason = dto.reason?.trim() || null;
    }

    if (dto.status === 'COMPLETED') {
      data.completedAt = new Date();
    }

    const appointment = await this.prisma.appointment.update({
      where: { id },
      data,
      select: appointmentSelect,
    });

    return this.serializeAppointment(appointment);
  }

  async getSummary(date?: string) {
    const selectedDay = date ? parseDateKey(date) : startOfDay(new Date());
    const selectedKey = formatDateKey(selectedDay);
    const weekStart = startOfWeek(selectedDay);
    const weekEnd = addDays(weekStart, 7);

    const appointments = await this.prisma.appointment.findMany({
      where: { dateTime: { gte: weekStart, lt: weekEnd } },
      orderBy: { dateTime: 'asc' },
      select: { dateTime: true, status: true },
    });

    const dayCounts = emptySummaryCounts();
    const byDate = new Map<string, ReturnType<typeof emptySummaryCounts>>();

    for (let index = 0; index < 7; index += 1) {
      byDate.set(formatDateKey(addDays(weekStart, index)), emptySummaryCounts());
    }

    for (const appointment of appointments) {
      const key = formatDateKey(appointment.dateTime);
      const bucket = byDate.get(key);

      if (bucket) {
        addStatusCount(bucket, appointment.status);
        bucket.total += 1;
      }

      if (key === selectedKey) {
        addStatusCount(dayCounts, appointment.status);
        dayCounts.total += 1;
      }
    }

    return {
      date: selectedKey,
      day: dayCounts,
      week: {
        start: formatDateKey(weekStart),
        end: formatDateKey(addDays(weekStart, 6)),
        days: Array.from(byDate.entries()).map(([day, counts], index) => ({
          date: day,
          label: APPOINTMENT_DAY_NAMES[index],
          ...counts,
        })),
      },
    };
  }

  async getAvailability(query: AppointmentAvailabilityQueryDto) {
    const doctor = await this.prisma.doctor.findUnique({
      where: { id: query.doctorId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        specialization: true,
        user: { select: { email: true, status: true, avatarUrl: true } },
        department: { select: { id: true, name: true } },
      },
    });

    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }

    if (doctor.user.status !== 'ACTIVE') {
      throw new BadRequestException(
        'This doctor is not accepting new appointments',
      );
    }

    const day = parseDateKey(query.date);
    const now = new Date();

    if (day.getTime() < startOfDay(now).getTime()) {
      throw new BadRequestException('Choose a current or future date');
    }

    const dayOfWeek = isoDayOfWeek(day);
    const dayEnd = addDays(day, 1);

    const [schedules, booked] = await Promise.all([
      this.prisma.doctorSchedule.findMany({
        where: { doctorId: doctor.id, dayOfWeek, isActive: true },
        orderBy: { startTime: 'asc' },
        select: availabilityScheduleSelect,
      }),
      this.prisma.appointment.findMany({
        where: {
          doctorId: doctor.id,
          dateTime: { gte: day, lt: dayEnd },
          status: { not: 'CANCELLED' },
        },
        select: { id: true, dateTime: true, durationMinutes: true },
      }),
    ]);

    const bookedRanges = booked.map((appointment) => ({
      start: appointment.dateTime,
      end: addMinutes(appointment.dateTime, appointment.durationMinutes),
    }));

    const slots = schedules.flatMap((schedule) =>
      buildSlots(schedule, day, now, bookedRanges),
    );

    return {
      doctor: {
        id: doctor.id,
        fullName: formatDoctorName(
          doctor.firstName,
          doctor.lastName,
          doctor.user.email,
        ),
        avatarUrl: doctor.user.avatarUrl,
        specialization: doctor.specialization,
        department: doctor.department,
      },
      date: query.date,
      dayOfWeek,
      dayName: APPOINTMENT_DAY_NAMES[dayOfWeek - 1],
      schedules: schedules.map((schedule) => ({
        id: schedule.id,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        slotMinutes: schedule.slotMinutes,
        room: schedule.room,
      })),
      slots,
    };
  }

  private async resolveBookingSlot({
    doctorId,
    patientId,
    start,
    excludeAppointmentId,
  }: BookingSlot) {
    if (start.getTime() <= Date.now()) {
      throw new BadRequestException('Choose an appointment time in the future');
    }

    if (start.getSeconds() !== 0 || start.getMilliseconds() !== 0) {
      throw new BadRequestException(
        'Choose a clinic slot from the available times',
      );
    }

    const dayStart = startOfDay(start);
    const dayEnd = addDays(dayStart, 1);
    const dayOfWeek = isoDayOfWeek(start);
    const startMinutes = start.getHours() * 60 + start.getMinutes();

    const schedules = await this.prisma.doctorSchedule.findMany({
      where: { doctorId, dayOfWeek, isActive: true },
      orderBy: { startTime: 'asc' },
      select: availabilityScheduleSelect,
    });

    const schedule = schedules.find((candidate) => {
      const scheduleStart = timeToMinutes(candidate.startTime);
      const scheduleEnd = timeToMinutes(candidate.endTime);

      return (
        startMinutes >= scheduleStart &&
        startMinutes + candidate.slotMinutes <= scheduleEnd &&
        (startMinutes - scheduleStart) % candidate.slotMinutes === 0
      );
    });

    if (!schedule) {
      throw new BadRequestException(
        'Choose an available clinic slot for this doctor',
      );
    }

    const end = addMinutes(start, schedule.slotMinutes);
    const exclude = excludeAppointmentId
      ? { NOT: { id: excludeAppointmentId } }
      : {};

    const [doctorAppointments, patientAppointments] = await Promise.all([
      this.prisma.appointment.findMany({
        where: {
          doctorId,
          dateTime: { gte: dayStart, lt: dayEnd },
          status: { not: 'CANCELLED' },
          ...exclude,
        },
        select: { id: true, dateTime: true, durationMinutes: true },
      }),
      this.prisma.appointment.findMany({
        where: {
          patientId,
          dateTime: { gte: dayStart, lt: dayEnd },
          status: { not: 'CANCELLED' },
          ...exclude,
        },
        select: { id: true, dateTime: true, durationMinutes: true },
      }),
    ]);

    const doctorConflict = doctorAppointments.some((appointment) =>
      overlaps(
        start,
        end,
        appointment.dateTime,
        addMinutes(appointment.dateTime, appointment.durationMinutes),
      ),
    );

    if (doctorConflict) {
      throw new ConflictException(
        'This time has just been booked. Choose another slot.',
      );
    }

    const patientConflict = patientAppointments.some((appointment) =>
      overlaps(
        start,
        end,
        appointment.dateTime,
        addMinutes(appointment.dateTime, appointment.durationMinutes),
      ),
    );

    if (patientConflict) {
      throw new ConflictException(
        'This patient already has an appointment at that time',
      );
    }

    return {
      schedule,
      durationMinutes: schedule.slotMinutes,
    };
  }

  private serializeAppointment(appointment: AppointmentRecord) {
    return {
      id: appointment.id,
      dateTime: appointment.dateTime.toISOString(),
      durationMinutes: appointment.durationMinutes,
      status: appointment.status,
      statusLabel:
        APPOINTMENT_STATUS_LABELS[appointment.status] ?? appointment.status,
      reason: appointment.reason,
      room: appointment.room,
      cancellationReason: appointment.cancellationReason,
      cancelledAt: appointment.cancelledAt?.toISOString() ?? null,
      completedAt: appointment.completedAt?.toISOString() ?? null,
      createdAt: appointment.createdAt.toISOString(),
      updatedAt: appointment.updatedAt.toISOString(),
      recordId: appointment.medicalRecord?.id ?? null,
      patient: {
        id: appointment.patient.id,
        firstName: appointment.patient.firstName,
        lastName: appointment.patient.lastName,
        fullName: `${appointment.patient.firstName} ${appointment.patient.lastName}`,
        dateOfBirth: appointment.patient.dateOfBirth.toISOString(),
        age: calculateAge(appointment.patient.dateOfBirth),
        gender: appointment.patient.gender,
        phone: appointment.patient.phone,
        photoUrl: appointment.patient.photoUrl,
      },
      doctor: {
        id: appointment.doctor.id,
        fullName: formatDoctorName(
          appointment.doctor.firstName,
          appointment.doctor.lastName,
          appointment.doctor.user.email,
        ),
        email: appointment.doctor.user.email,
        phone: appointment.doctor.phone,
        avatarUrl: appointment.doctor.user.avatarUrl,
        specialization: appointment.doctor.specialization,
        department: appointment.doctor.department,
      },
    };
  }
}

function emptySummaryCounts() {
  return {
    total: 0,
    scheduled: 0,
    completed: 0,
    cancelled: 0,
    noShow: 0,
  };
}

function addStatusCount(
  counts: ReturnType<typeof emptySummaryCounts>,
  status: string,
) {
  if (!(APPOINTMENT_STATUSES as readonly string[]).includes(status)) return;

  if (status === 'SCHEDULED') counts.scheduled += 1;
  if (status === 'COMPLETED') counts.completed += 1;
  if (status === 'CANCELLED') counts.cancelled += 1;
  if (status === 'NO_SHOW') counts.noShow += 1;
}

function buildSlots(
  schedule: AvailabilitySchedule,
  day: Date,
  now: Date,
  booked: { start: Date; end: Date }[],
) {
  const slots: {
    start: string;
    end: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    room: string | null;
    scheduleId: string;
    available: boolean;
    state: 'available' | 'booked' | 'past';
  }[] = [];

  const startMinutes = timeToMinutes(schedule.startTime);
  const endMinutes = timeToMinutes(schedule.endTime);

  for (
    let minutes = startMinutes;
    minutes + schedule.slotMinutes <= endMinutes;
    minutes += schedule.slotMinutes
  ) {
    const start = dateAtMinutes(day, minutes);
    const end = addMinutes(start, schedule.slotMinutes);
    const isBooked = booked.some((range) =>
      overlaps(start, end, range.start, range.end),
    );
    const isPast = start.getTime() < now.getTime();

    slots.push({
      start: start.toISOString(),
      end: end.toISOString(),
      startTime: formatMinutes(minutes),
      endTime: formatMinutes(minutes + schedule.slotMinutes),
      durationMinutes: schedule.slotMinutes,
      room: schedule.room,
      scheduleId: schedule.id,
      available: !isBooked && !isPast,
      state: isBooked ? 'booked' : isPast ? 'past' : 'available',
    });
  }

  return slots;
}

function parseDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException('Enter a valid appointment date and time');
  }

  return date;
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1, 0, 0, 0, 0);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    throw new BadRequestException('Enter a valid date');
  }

  return date;
}

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function startOfWeek(date: Date) {
  const value = startOfDay(date);
  const day = value.getDay();
  return addDays(value, day === 0 ? -6 : 1 - day);
}

function addDays(date: Date, amount: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + amount);
  return value;
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function dateAtMinutes(day: Date, minutes: number) {
  const value = new Date(day);
  value.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return value;
}

function timeToMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function formatMinutes(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function formatDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function isoDayOfWeek(date: Date) {
  const day = date.getDay();
  return day === 0 ? 7 : day;
}

function overlaps(
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date,
) {
  return startA.getTime() < endB.getTime() && endA.getTime() > startB.getTime();
}

function calculateAge(dateOfBirth: Date) {
  const now = new Date();
  let age = now.getFullYear() - dateOfBirth.getFullYear();
  const month = now.getMonth() - dateOfBirth.getMonth();

  if (month < 0 || (month === 0 && now.getDate() < dateOfBirth.getDate())) {
    age -= 1;
  }

  return age;
}
