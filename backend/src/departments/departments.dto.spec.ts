import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

async function validationErrors<T extends object>(
  type: new () => T,
  payload: Record<string, unknown>,
) {
  return validate(plainToInstance(type, payload));
}

function propertyNames(errors: Awaited<ReturnType<typeof validationErrors>>) {
  return errors.map((error) => error.property);
}

describe('department DTO validation', () => {
  const validDepartment = {
    name: '  Heart   Centre  ',
    description: 'Specialist cardiac care',
    location: 'Level 3',
    phone: '+94 11 245 8110',
  };

  it('accepts a valid department and normalizes whitespace', async () => {
    const dto = plainToInstance(CreateDepartmentDto, validDepartment);

    await expect(validate(dto)).resolves.toHaveLength(0);
    expect(dto.name).toBe('Heart Centre');
  });

  it('rejects invalid names and phone numbers', async () => {
    const errors = await validationErrors(CreateDepartmentDto, {
      ...validDepartment,
      name: '***',
      phone: 'call reception',
    });

    expect(propertyNames(errors)).toEqual(
      expect.arrayContaining(['name', 'phone']),
    );
  });

  it('rejects oversized optional text', async () => {
    const errors = await validationErrors(CreateDepartmentDto, {
      ...validDepartment,
      description: 'a'.repeat(501),
      location: 'b'.repeat(161),
    });

    expect(propertyNames(errors)).toEqual(
      expect.arrayContaining(['description', 'location']),
    );
  });

  it('accepts partial updates and cleared optional fields', async () => {
    await expect(
      validationErrors(UpdateDepartmentDto, {}),
    ).resolves.toHaveLength(0);
    await expect(
      validationErrors(UpdateDepartmentDto, {
        description: null,
        location: null,
        phone: null,
      }),
    ).resolves.toHaveLength(0);
  });
});
