import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreatePatientDto } from './dto/create-patient.dto';
import { PatientQueryDto } from './dto/patient-query.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';

async function validationErrors<T extends object>(
  type: new () => T,
  payload: Record<string, unknown>,
) {
  return validate(plainToInstance(type, payload));
}

function propertyNames(errors: Awaited<ReturnType<typeof validationErrors>>) {
  return errors.map((error) => error.property);
}

describe('patient DTO validation', () => {
  const validPatient = {
    firstName: '  Nimal   ',
    lastName: 'Perera',
    dateOfBirth: '1956-05-10',
    gender: 'Male',
    phone: '+94 77 245 1180',
    address: '12 Temple Road, Colombo',
  };

  it('accepts a valid registration and normalizes whitespace', async () => {
    const dto = plainToInstance(CreatePatientDto, validPatient);

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.firstName).toBe('Nimal');
  });

  it('rejects invalid names, gender, phone and date', async () => {
    const errors = await validationErrors(CreatePatientDto, {
      ...validPatient,
      firstName: 'N1mal',
      lastName: '',
      gender: 'Unknown',
      phone: 'call me',
      dateOfBirth: 'yesterday',
    });

    expect(propertyNames(errors)).toEqual(
      expect.arrayContaining([
        'firstName',
        'lastName',
        'gender',
        'phone',
        'dateOfBirth',
      ]),
    );
  });

  it('rejects an address longer than 300 characters', async () => {
    const errors = await validationErrors(CreatePatientDto, {
      ...validPatient,
      address: 'a'.repeat(301),
    });

    expect(propertyNames(errors)).toContain('address');
  });

  it('accepts partial updates but validates supplied values', async () => {
    await expect(validationErrors(UpdatePatientDto, {})).resolves.toHaveLength(
      0,
    );

    const errors = await validationErrors(UpdatePatientDto, {
      gender: 'Female',
      phone: '1',
    });

    expect(propertyNames(errors)).toEqual(['phone']);
  });

  it('validates list filters and sorting', async () => {
    await expect(
      validationErrors(PatientQueryDto, {
        gender: 'Female',
        sortBy: 'firstName',
        sortOrder: 'asc',
      }),
    ).resolves.toHaveLength(0);

    const errors = await validationErrors(PatientQueryDto, {
      gender: 'Unknown',
      sortBy: 'phone',
      sortOrder: 'up',
    });

    expect(propertyNames(errors)).toEqual(
      expect.arrayContaining(['gender', 'sortBy', 'sortOrder']),
    );
  });
});
