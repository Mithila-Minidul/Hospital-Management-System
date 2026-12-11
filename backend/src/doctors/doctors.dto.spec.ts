import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateDoctorDto } from './dto/create-doctor.dto';
import { CreateDoctorScheduleDto } from './dto/create-doctor-schedule.dto';
import { DoctorQueryDto } from './dto/doctor-query.dto';
import { UpdateDoctorDto } from './dto/update-doctor.dto';
import { UpdateDoctorScheduleDto } from './dto/update-doctor-schedule.dto';

async function validationErrors<T extends object>(
  type: new () => T,
  payload: Record<string, unknown>,
) {
  return validate(plainToInstance(type, payload));
}

function propertyNames(errors: Awaited<ReturnType<typeof validationErrors>>) {
  return errors.map((error) => error.property);
}

describe('doctor DTO validation', () => {
  const validDoctor = {
    email: '  ANUSHKA@example.test ',
    password: '123456789',
    firstName: '  Anushka  ',
    lastName: 'Perera',
    gender: 'FEMALE',
    phone: '+94 77 230 4108',
    departmentId: 'demo-dept-cardiology',
    specialization: 'Consultant Cardiologist',
    licenseNumber: 'SLMC-NEW-1001',
    bio: 'Preventive cardiology',
  };

  it('accepts a valid doctor and normalizes values', async () => {
    const dto = plainToInstance(CreateDoctorDto, validDoctor);

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.email).toBe('anushka@example.test');
    expect(dto.firstName).toBe('Anushka');
  });

  it('rejects invalid account and professional details', async () => {
    const errors = await validationErrors(CreateDoctorDto, {
      ...validDoctor,
      email: 'not-an-email',
      password: 'short',
      firstName: 'Anushka1',
      gender: 'UNKNOWN',
      licenseNumber: '***',
    });

    expect(propertyNames(errors)).toEqual(
      expect.arrayContaining([
        'email',
        'password',
        'firstName',
        'gender',
        'licenseNumber',
      ]),
    );
  });

  it('accepts partial updates and validates supplied values', async () => {
    await expect(validationErrors(UpdateDoctorDto, {})).resolves.toHaveLength(
      0,
    );

    const errors = await validationErrors(UpdateDoctorDto, {
      status: 'PENDING',
      phone: '1',
    });

    expect(propertyNames(errors)).toEqual(
      expect.arrayContaining(['status', 'phone']),
    );
  });

  it('validates list filters and boolean query values', async () => {
    const dto = plainToInstance(DoctorQueryDto, {
      status: 'ACTIVE',
      withSchedules: 'true',
      sortBy: 'name',
      sortOrder: 'desc',
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.withSchedules).toBe(true);

    const errors = await validationErrors(DoctorQueryDto, {
      status: 'PENDING',
      sortBy: 'specialization',
      sortOrder: 'up',
    });

    expect(propertyNames(errors)).toEqual(
      expect.arrayContaining(['status', 'sortBy', 'sortOrder']),
    );
  });

  it('validates schedule blocks', async () => {
    const valid = plainToInstance(CreateDoctorScheduleDto, {
      dayOfWeek: '1',
      startTime: '09:00',
      endTime: '12:00',
      slotMinutes: '15',
      room: 'Cardiology Room 3',
    });

    await expect(validate(valid)).resolves.toHaveLength(0);
    expect(valid.dayOfWeek).toBe(1);
    expect(valid.slotMinutes).toBe(15);

    const errors = await validationErrors(CreateDoctorScheduleDto, {
      dayOfWeek: 8,
      startTime: '9am',
      endTime: '25:00',
      slotMinutes: 2,
    });

    expect(propertyNames(errors)).toEqual(
      expect.arrayContaining([
        'dayOfWeek',
        'startTime',
        'endTime',
        'slotMinutes',
      ]),
    );

    await expect(
      validationErrors(UpdateDoctorScheduleDto, { isActive: false }),
    ).resolves.toHaveLength(0);
  });
});
