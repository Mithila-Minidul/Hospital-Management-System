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
  CRITICAL_STOCK_THRESHOLD,
  EXPIRY_WINDOW_DAYS,
  LOW_STOCK_THRESHOLD,
  MEDICINE_CATEGORY_LABELS,
  MEDICINE_FORM_LABELS,
  PRESCRIPTION_STATUS_LABELS,
  STOCK_MOVEMENT_LABELS,
  STOCK_STATUS_LABELS,
  stockStatusFor,
} from './pharmacy.constants';
import type { AdjustStockDto } from './dto/adjust-stock.dto';
import type { CancelPrescriptionDto } from './dto/cancel-prescription.dto';
import type { CreateMedicineDto } from './dto/create-medicine.dto';
import type { DispensePrescriptionDto } from './dto/dispense-prescription.dto';
import type { MedicineQueryDto } from './dto/medicine-query.dto';
import type { PrescriptionQueryDto } from './dto/prescription-query.dto';
import type { UpdateMedicineDto } from './dto/update-medicine.dto';

const patientSelect = {
  id: true,
  firstName: true,
  lastName: true,
  dateOfBirth: true,
  gender: true,
  phone: true,
  photoUrl: true,
} satisfies Prisma.PatientSelect;

const doctorSelect = {
  id: true,
  firstName: true,
  lastName: true,
  specialization: true,
  user: { select: { email: true, avatarUrl: true } },
  department: { select: { name: true } },
} satisfies Prisma.DoctorSelect;

const stockSelect = {
  id: true,
  name: true,
  category: true,
  form: true,
  strength: true,
  unit: true,
  batchNumber: true,
  stockQuantity: true,
  price: true,
  expiryDate: true,
  isActive: true,
} satisfies Prisma.MedicineSelect;

const medicineListSelect = {
  ...stockSelect,
  supplier: true,
  location: true,
  description: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { prescriptionItems: true, movements: true } },
} satisfies Prisma.MedicineSelect;

const medicineDetailSelect = {
  ...medicineListSelect,
  movements: {
    orderBy: { createdAt: 'desc' },
    take: 40,
    select: {
      id: true,
      type: true,
      quantity: true,
      balanceAfter: true,
      reason: true,
      reference: true,
      createdAt: true,
      createdBy: {
        select: { firstName: true, lastName: true, email: true, avatarUrl: true },
      },
    },
  },
} satisfies Prisma.MedicineSelect;

const prescriptionSelect = {
  id: true,
  status: true,
  notes: true,
  dispenseNotes: true,
  createdAt: true,
  dispensedAt: true,
  cancelledAt: true,
  cancelReason: true,
  dispensedBy: {
    select: { firstName: true, lastName: true, email: true, avatarUrl: true },
  },
  medicalRecord: {
    select: {
      id: true,
      diagnosis: true,
      createdAt: true,
      patient: { select: patientSelect },
      doctor: { select: doctorSelect },
    },
  },
  items: {
    orderBy: { id: 'asc' },
    select: {
      id: true,
      quantity: true,
      dosage: true,
      unitPrice: true,
      medicine: {
        select: {
          id: true,
          name: true,
          category: true,
          form: true,
          strength: true,
          unit: true,
          price: true,
          stockQuantity: true,
          expiryDate: true,
          isActive: true,
        },
      },
    },
  },
} satisfies Prisma.PrescriptionSelect;

type MedicineRecord = Prisma.MedicineGetPayload<{
  select: typeof medicineListSelect;
}>;

type MedicineDetailRecord = Prisma.MedicineGetPayload<{
  select: typeof medicineDetailSelect;
}>;

type StockRecord = Prisma.MedicineGetPayload<{ select: typeof stockSelect }>;

type PrescriptionRecord = Prisma.PrescriptionGetPayload<{
  select: typeof prescriptionSelect;
}>;

const ALERT_RANK: Record<string, number> = {
  EXPIRED: 0,
  OUT_OF_STOCK: 1,
  CRITICAL: 2,
  EXPIRING: 3,
  LOW: 4,
};

@Injectable()
export class PharmacyService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const snapshot = await this.loadInventorySnapshot();
    return snapshot.summary;
  }

  async getWorklist() {
    const [snapshot, queue, dispensed] = await Promise.all([
      this.loadInventorySnapshot(),
      this.prisma.prescription.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: 60,
        select: prescriptionSelect,
      }),
      this.prisma.prescription.findMany({
        where: {
          status: 'DISPENSED',
          dispensedAt: { gte: startOfDay(new Date()) },
        },
        orderBy: { dispensedAt: 'desc' },
        take: 12,
        select: prescriptionSelect,
      }),
    ]);

    return {
      summary: snapshot.summary,
      queue: queue.map((prescription) =>
        this.serializePrescription(prescription),
      ),
      dispensed: dispensed.map((prescription) =>
        this.serializePrescription(prescription),
      ),
      alerts: this.buildAlerts(snapshot.medicines),
    };
  }

  async findAllMedicines(query: MedicineQueryDto) {
    const pagination = getPagination(query);
    const now = new Date();
    const expiryLimit = addDays(now, EXPIRY_WINDOW_DAYS);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.MedicineWhereInput = {};

    if (query.category) where.category = query.category;
    if (query.supplier) {
      where.supplier = { contains: query.supplier, mode: 'insensitive' };
    }

    switch (query.stockStatus) {
      case 'EXPIRED':
        where.expiryDate = { lt: now };
        break;
      case 'OUT_OF_STOCK':
        where.stockQuantity = { lte: 0 };
        where.expiryDate = { gte: now };
        break;
      case 'CRITICAL':
        where.stockQuantity = { gt: 0, lte: CRITICAL_STOCK_THRESHOLD };
        where.expiryDate = { gte: now };
        break;
      case 'LOW':
        where.stockQuantity = { gt: 0, lte: LOW_STOCK_THRESHOLD };
        where.expiryDate = { gte: now };
        break;
      case 'EXPIRING':
        where.expiryDate = { gte: now, lte: expiryLimit };
        break;
      case 'IN_STOCK':
        where.stockQuantity = { gt: LOW_STOCK_THRESHOLD };
        where.expiryDate = { gt: expiryLimit };
        break;
      default:
        break;
    }

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          { name: { contains: term, mode: 'insensitive' } },
          { batchNumber: { contains: term, mode: 'insensitive' } },
          { supplier: { contains: term, mode: 'insensitive' } },
        ],
      }));
    }

    const sortBy = query.sortBy ?? 'name';
    const sortOrder: Prisma.SortOrder =
      query.sortOrder === 'desc' ? 'desc' : 'asc';

    const orderBy: Prisma.MedicineOrderByWithRelationInput =
      sortBy === 'stockQuantity'
        ? { stockQuantity: sortOrder }
        : sortBy === 'expiryDate'
          ? { expiryDate: sortOrder }
          : sortBy === 'price'
            ? { price: sortOrder }
            : sortBy === 'updatedAt'
              ? { updatedAt: sortOrder }
              : { name: sortOrder };

    const [total, medicines] = await Promise.all([
      this.prisma.medicine.count({ where }),
      this.prisma.medicine.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: medicineListSelect,
      }),
    ]);

    return buildPaginatedResult(
      medicines.map((medicine) => this.serializeMedicine(medicine)),
      total,
      pagination,
    );
  }

  async findOneMedicine(id: string) {
    const medicine = await this.prisma.medicine.findUnique({
      where: { id },
      select: medicineDetailSelect,
    });

    if (!medicine) {
      throw new NotFoundException('Medicine not found');
    }

    return this.serializeMedicineDetail(medicine);
  }

  async createMedicine(dto: CreateMedicineDto, userId: string) {
    const name = normalizeLabel(dto.name);
    await this.ensureNameAvailable(name);

    const expiryDate = parseDate(dto.expiryDate, 'Enter a valid expiry date');
    const openingStock = dto.stockQuantity ?? 0;

    const created = await this.prisma.$transaction(async (tx) => {
      const medicine = await tx.medicine.create({
        data: {
          name,
          category: dto.category,
          form: dto.form,
          strength: cleanOptionalText(dto.strength),
          unit: dto.unit,
          batchNumber: cleanOptionalText(dto.batchNumber),
          supplier: cleanOptionalText(dto.supplier),
          location: cleanOptionalText(dto.location),
          description: cleanOptionalText(dto.description),
          stockQuantity: openingStock,
          price: dto.price,
          expiryDate,
          isActive: dto.isActive ?? true,
        },
        select: { id: true },
      });

      if (openingStock > 0) {
        await tx.stockMovement.create({
          data: {
            medicineId: medicine.id,
            type: 'RECEIVED',
            quantity: openingStock,
            balanceAfter: openingStock,
            reason: 'Opening stock',
            createdById: userId,
          },
        });
      }

      return medicine;
    });

    return this.findOneMedicine(created.id);
  }

  async updateMedicine(id: string, dto: UpdateMedicineDto) {
    const existing = await this.prisma.medicine.findUnique({
      where: { id },
      select: { id: true, name: true },
    });

    if (!existing) {
      throw new NotFoundException('Medicine not found');
    }

    if (dto.name !== undefined) {
      const name = normalizeLabel(dto.name);
      await this.ensureNameAvailable(name, id);
      dto = { ...dto, name };
    }

    const expiryDate =
      dto.expiryDate !== undefined
        ? parseDate(dto.expiryDate, 'Enter a valid expiry date')
        : undefined;

    await this.prisma.medicine.update({
      where: { id },
      data: {
        name: dto.name,
        category: dto.category,
        form: dto.form,
        strength:
          dto.strength !== undefined
            ? cleanOptionalText(dto.strength)
            : undefined,
        unit: dto.unit,
        batchNumber:
          dto.batchNumber !== undefined
            ? cleanOptionalText(dto.batchNumber)
            : undefined,
        supplier:
          dto.supplier !== undefined
            ? cleanOptionalText(dto.supplier)
            : undefined,
        location:
          dto.location !== undefined
            ? cleanOptionalText(dto.location)
            : undefined,
        description:
          dto.description !== undefined
            ? cleanOptionalText(dto.description)
            : undefined,
        price: dto.price,
        expiryDate,
        isActive: dto.isActive,
      },
    });

    return this.findOneMedicine(id);
  }

  async removeMedicine(id: string) {
    const medicine = await this.prisma.medicine.findUnique({
      where: { id },
      select: {
        id: true,
        _count: { select: { prescriptionItems: true, movements: true } },
      },
    });

    if (!medicine) {
      throw new NotFoundException('Medicine not found');
    }

    if (
      medicine._count.prescriptionItems > 0 ||
      medicine._count.movements > 0
    ) {
      throw new BadRequestException(
        'This medicine has stock or prescription history. Deactivate it instead of deleting.',
      );
    }

    await this.prisma.medicine.delete({ where: { id } });

    return { id, deleted: true };
  }

  async adjustStock(id: string, dto: AdjustStockDto, userId: string) {
    const reason = dto.reason.trim();

    await this.prisma.$transaction(async (tx) => {
      const medicine = await tx.medicine.findUnique({
        where: { id },
        select: { id: true, stockQuantity: true },
      });

      if (!medicine) {
        throw new NotFoundException('Medicine not found');
      }

      let balanceAfter: number;

      if (dto.quantity > 0) {
        const updated = await tx.medicine.update({
          where: { id },
          data: { stockQuantity: { increment: dto.quantity } },
          select: { stockQuantity: true },
        });
        balanceAfter = updated.stockQuantity;
      } else {
        const quantity = Math.abs(dto.quantity);
        const updated = await tx.medicine.updateMany({
          where: { id, stockQuantity: { gte: quantity } },
          data: { stockQuantity: { decrement: quantity } },
        });

        if (updated.count === 0) {
          throw new ConflictException(
            `Only ${medicine.stockQuantity} in stock — cannot remove ${quantity}.`,
          );
        }

        const refreshed = await tx.medicine.findUnique({
          where: { id },
          select: { stockQuantity: true },
        });
        balanceAfter = refreshed?.stockQuantity ?? 0;
      }

      await tx.stockMovement.create({
        data: {
          medicineId: id,
          type: dto.quantity > 0 ? 'RECEIVED' : 'ADJUSTED',
          quantity: dto.quantity,
          balanceAfter,
          reason,
          createdById: userId,
        },
      });
    });

    return this.findOneMedicine(id);
  }

  async findAllPrescriptions(query: PrescriptionQueryDto) {
    const pagination = getPagination(query);
    const searchTerms = (query.search ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where: Prisma.PrescriptionWhereInput = {};
    const recordWhere: Prisma.MedicalRecordWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.patientId) recordWhere.patientId = query.patientId;
    if (query.doctorId) recordWhere.doctorId = query.doctorId;
    if (Object.keys(recordWhere).length > 0) where.medicalRecord = recordWhere;

    if (searchTerms.length > 0) {
      where.AND = searchTerms.map((term) => ({
        OR: [
          {
            medicalRecord: {
              patient: {
                firstName: { contains: term, mode: 'insensitive' },
              },
            },
          },
          {
            medicalRecord: {
              patient: { lastName: { contains: term, mode: 'insensitive' } },
            },
          },
          {
            medicalRecord: {
              patient: { phone: { contains: term } },
            },
          },
          {
            medicalRecord: {
              doctor: {
                firstName: { contains: term, mode: 'insensitive' },
              },
            },
          },
          {
            medicalRecord: {
              doctor: {
                lastName: { contains: term, mode: 'insensitive' },
              },
            },
          },
          {
            medicalRecord: {
              diagnosis: { contains: term, mode: 'insensitive' },
            },
          },
          {
            items: {
              some: {
                medicine: { name: { contains: term, mode: 'insensitive' } },
              },
            },
          },
        ],
      }));
    }

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder: Prisma.SortOrder =
      query.sortOrder === 'asc' ? 'asc' : 'desc';

    const orderBy: Prisma.PrescriptionOrderByWithRelationInput =
      sortBy === 'dispensedAt'
        ? { dispensedAt: { sort: sortOrder, nulls: 'last' } }
        : { createdAt: sortOrder };

    const [total, prescriptions] = await Promise.all([
      this.prisma.prescription.count({ where }),
      this.prisma.prescription.findMany({
        where,
        orderBy,
        skip: pagination.skip,
        take: pagination.take,
        select: prescriptionSelect,
      }),
    ]);

    return buildPaginatedResult(
      prescriptions.map((prescription) =>
        this.serializePrescription(prescription),
      ),
      total,
      pagination,
    );
  }

  async findOnePrescription(id: string) {
    const prescription = await this.prisma.prescription.findUnique({
      where: { id },
      select: prescriptionSelect,
    });

    if (!prescription) {
      throw new NotFoundException('Prescription not found');
    }

    return this.serializePrescription(prescription);
  }

  async dispensePrescription(
    id: string,
    dto: DispensePrescriptionDto,
    userId: string,
  ) {
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      const prescription = await tx.prescription.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          items: {
            select: {
              quantity: true,
              medicine: {
                select: {
                  id: true,
                  name: true,
                  stockQuantity: true,
                  expiryDate: true,
                  isActive: true,
                },
              },
            },
          },
        },
      });

      if (!prescription) {
        throw new NotFoundException('Prescription not found');
      }

      if (prescription.status !== 'PENDING') {
        throw new ConflictException(
          'Only a prescription awaiting dispensing can be dispensed',
        );
      }

      if (prescription.items.length === 0) {
        throw new BadRequestException('This prescription has no medicines');
      }

      const problems: string[] = [];

      for (const item of prescription.items) {
        const medicine = item.medicine;

        if (!medicine.isActive) {
          problems.push(`${medicine.name} is inactive`);
          continue;
        }

        if (medicine.expiryDate.getTime() < now.getTime()) {
          problems.push(`${medicine.name} has expired`);
          continue;
        }

        if (medicine.stockQuantity < item.quantity) {
          problems.push(
            `${medicine.name}: need ${item.quantity}, ${medicine.stockQuantity} in stock`,
          );
        }
      }

      if (problems.length > 0) {
        throw new ConflictException(
          `Cannot dispense this prescription. ${problems.join('; ')}.`,
        );
      }

      const claimed = await tx.prescription.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: 'DISPENSED',
          dispensedAt: now,
          dispensedById: userId,
          dispenseNotes: cleanOptionalText(dto.notes),
        },
      });

      if (claimed.count === 0) {
        throw new ConflictException(
          'This prescription was already processed by another user',
        );
      }

      for (const item of prescription.items) {
        const medicine = item.medicine;
        const updated = await tx.medicine.updateMany({
          where: { id: medicine.id, stockQuantity: { gte: item.quantity } },
          data: { stockQuantity: { decrement: item.quantity } },
        });

        if (updated.count === 0) {
          throw new ConflictException(
            `${medicine.name} no longer has enough stock`,
          );
        }

        const refreshed = await tx.medicine.findUnique({
          where: { id: medicine.id },
          select: { stockQuantity: true },
        });

        await tx.stockMovement.create({
          data: {
            medicineId: medicine.id,
            type: 'DISPENSED',
            quantity: -item.quantity,
            balanceAfter: refreshed?.stockQuantity ?? 0,
            reason: 'Prescription dispensed',
            reference: id,
            createdById: userId,
          },
        });
      }
    });

    return this.findOnePrescription(id);
  }

  async cancelPrescription(id: string, dto: CancelPrescriptionDto) {
    const existing = await this.prisma.prescription.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new NotFoundException('Prescription not found');
    }

    if (existing.status !== 'PENDING') {
      throw new ConflictException(
        'Only a prescription awaiting dispensing can be cancelled',
      );
    }

    const cancelled = await this.prisma.prescription.updateMany({
      where: { id, status: 'PENDING' },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelReason: dto.reason.trim(),
      },
    });

    if (cancelled.count === 0) {
      throw new ConflictException(
        'This prescription was already processed by another user',
      );
    }

    return this.findOnePrescription(id);
  }

  private async loadInventorySnapshot() {
    const now = new Date();
    const expiryLimit = addDays(now, EXPIRY_WINDOW_DAYS);

    const [medicines, pendingPrescriptions, dispensedToday] = await Promise.all([
      this.prisma.medicine.findMany({
        orderBy: { name: 'asc' },
        select: stockSelect,
      }),
      this.prisma.prescription.count({ where: { status: 'PENDING' } }),
      this.prisma.prescription.count({
        where: {
          status: 'DISPENSED',
          dispensedAt: { gte: startOfDay(now) },
        },
      }),
    ]);

    const active = medicines.filter((medicine) => medicine.isActive);
    let lowStock = 0;
    let criticalStock = 0;
    let outOfStock = 0;
    let expiringSoon = 0;
    let expired = 0;
    let stockValue = 0;

    for (const medicine of active) {
      if (medicine.stockQuantity <= LOW_STOCK_THRESHOLD) lowStock += 1;
      if (
        medicine.stockQuantity > 0 &&
        medicine.stockQuantity <= CRITICAL_STOCK_THRESHOLD
      ) {
        criticalStock += 1;
      }
      if (medicine.stockQuantity <= 0) outOfStock += 1;
      if (medicine.expiryDate.getTime() < now.getTime()) {
        expired += 1;
      } else if (medicine.expiryDate.getTime() <= expiryLimit.getTime()) {
        expiringSoon += 1;
      }
      stockValue += medicine.stockQuantity * Number(medicine.price);
    }

    return {
      medicines,
      summary: {
        totalMedicines: medicines.length,
        activeMedicines: active.length,
        lowStock,
        criticalStock,
        outOfStock,
        expiringSoon,
        expired,
        stockValue: round2(stockValue),
        pendingPrescriptions,
        dispensedToday,
      },
    };
  }

  private buildAlerts(medicines: StockRecord[]) {
    const now = new Date();

    return medicines
      .filter((medicine) => medicine.isActive)
      .map((medicine) => ({
        medicine,
        status: stockStatusFor(medicine, now),
      }))
      .filter(
        (entry) => entry.status !== 'IN_STOCK' && entry.status !== 'INACTIVE',
      )
      .sort(
        (a, b) =>
          (ALERT_RANK[a.status] ?? 9) - (ALERT_RANK[b.status] ?? 9) ||
          a.medicine.stockQuantity - b.medicine.stockQuantity ||
          a.medicine.name.localeCompare(b.medicine.name),
      )
      .slice(0, 8)
      .map(({ medicine, status }) => ({
        id: medicine.id,
        name: medicine.name,
        category: medicine.category,
        categoryLabel:
          MEDICINE_CATEGORY_LABELS[medicine.category] ??
          humanizeStatus(medicine.category),
        form: medicine.form,
        formLabel:
          MEDICINE_FORM_LABELS[medicine.form] ?? humanizeStatus(medicine.form),
        strength: medicine.strength,
        unit: medicine.unit,
        batchNumber: medicine.batchNumber,
        stockQuantity: medicine.stockQuantity,
        price: Number(medicine.price),
        expiryDate: medicine.expiryDate.toISOString(),
        stockStatus: status,
        stockStatusLabel: STOCK_STATUS_LABELS[status] ?? status,
      }));
  }

  private serializeMedicine(medicine: MedicineRecord) {
    const status = stockStatusFor(medicine);
    const price = Number(medicine.price);

    return {
      id: medicine.id,
      name: medicine.name,
      category: medicine.category,
      categoryLabel:
        MEDICINE_CATEGORY_LABELS[medicine.category] ??
        humanizeStatus(medicine.category),
      form: medicine.form,
      formLabel:
        MEDICINE_FORM_LABELS[medicine.form] ?? humanizeStatus(medicine.form),
      strength: medicine.strength,
      unit: medicine.unit,
      batchNumber: medicine.batchNumber,
      supplier: medicine.supplier,
      location: medicine.location,
      description: medicine.description,
      stockQuantity: medicine.stockQuantity,
      price,
      value: round2(price * medicine.stockQuantity),
      expiryDate: medicine.expiryDate.toISOString(),
      isActive: medicine.isActive,
      stockStatus: status,
      stockStatusLabel: STOCK_STATUS_LABELS[status] ?? status,
      prescriptionCount: medicine._count.prescriptionItems,
      movementCount: medicine._count.movements,
      createdAt: medicine.createdAt.toISOString(),
      updatedAt: medicine.updatedAt.toISOString(),
    };
  }

  private serializeMedicineDetail(medicine: MedicineDetailRecord) {
    return {
      ...this.serializeMedicine(medicine),
      movements: medicine.movements.map((movement) => ({
        id: movement.id,
        type: movement.type,
        typeLabel:
          STOCK_MOVEMENT_LABELS[movement.type] ??
          humanizeStatus(movement.type),
        quantity: movement.quantity,
        balanceAfter: movement.balanceAfter,
        reason: movement.reason,
        reference: movement.reference,
        createdAt: movement.createdAt.toISOString(),
        createdBy: movement.createdBy
          ? formatUserName(movement.createdBy)
          : 'System',
        createdByAvatarUrl: movement.createdBy?.avatarUrl ?? null,
      })),
    };
  }

  private serializePrescription(prescription: PrescriptionRecord) {
    const items = prescription.items.map((item) => {
      const medicine = item.medicine;
      const unitPrice =
        Number(item.unitPrice) > 0
          ? Number(item.unitPrice)
          : Number(medicine.price);
      const lineTotal = round2(unitPrice * item.quantity);

      return {
        id: item.id,
        medicineId: medicine.id,
        medicineName: medicine.name,
        category: medicine.category,
        categoryLabel:
          MEDICINE_CATEGORY_LABELS[medicine.category] ??
          humanizeStatus(medicine.category),
        form: medicine.form,
        formLabel:
          MEDICINE_FORM_LABELS[medicine.form] ?? humanizeStatus(medicine.form),
        strength: medicine.strength,
        unit: medicine.unit,
        quantity: item.quantity,
        dosage: item.dosage,
        unitPrice,
        lineTotal,
        stockQuantity: medicine.stockQuantity,
        isActive: medicine.isActive,
        expired: medicine.expiryDate.getTime() < Date.now(),
      };
    });

    const patient = prescription.medicalRecord.patient;
    const doctor = prescription.medicalRecord.doctor;

    return {
      id: prescription.id,
      status: prescription.status,
      statusLabel:
        PRESCRIPTION_STATUS_LABELS[prescription.status] ??
        humanizeStatus(prescription.status),
      notes: prescription.notes,
      dispenseNotes: prescription.dispenseNotes,
      createdAt: prescription.createdAt.toISOString(),
      dispensedAt: prescription.dispensedAt?.toISOString() ?? null,
      cancelledAt: prescription.cancelledAt?.toISOString() ?? null,
      cancelReason: prescription.cancelReason,
      dispensedBy: prescription.dispensedBy
        ? formatUserName(prescription.dispensedBy)
        : null,
      dispensedByAvatarUrl: prescription.dispensedBy?.avatarUrl ?? null,
      record: {
        id: prescription.medicalRecord.id,
        diagnosis: prescription.medicalRecord.diagnosis,
        createdAt: prescription.medicalRecord.createdAt.toISOString(),
      },
      patient: {
        id: patient.id,
        firstName: patient.firstName,
        lastName: patient.lastName,
        fullName: `${patient.firstName} ${patient.lastName}`.trim(),
        dateOfBirth: patient.dateOfBirth.toISOString(),
        age: calculateAge(patient.dateOfBirth),
        gender: patient.gender,
        phone: patient.phone,
        photoUrl: patient.photoUrl,
      },
      doctor: {
        id: doctor.id,
        fullName: formatDoctorName(
          doctor.firstName,
          doctor.lastName,
          doctor.user.email,
        ),
        avatarUrl: doctor.user.avatarUrl,
        specialization: doctor.specialization,
        department: doctor.department.name,
      },
      items,
      itemCount: items.length,
      totalQuantity: items.reduce((total, item) => total + item.quantity, 0),
      total: round2(items.reduce((total, item) => total + item.lineTotal, 0)),
    };
  }

  private async ensureNameAvailable(name: string, excludeId?: string) {
    const existing = await this.prisma.medicine.findFirst({
      where: {
        name: { equals: name, mode: 'insensitive' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true },
    });

    if (existing) {
      throw new BadRequestException('A medicine with this name already exists');
    }
  }
}

function normalizeLabel(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

function cleanOptionalText(value: string | null | undefined) {
  if (!value) return null;

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseDate(value: string, message: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(message);
  }

  return date;
}

function formatUserName(user: {
  firstName: string | null;
  lastName: string | null;
  email: string;
}) {
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  return name || user.email;
}

function humanizeStatus(status: string) {
  return status
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function startOfDay(date: Date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function addDays(date: Date, amount: number) {
  const value = new Date(date);
  value.setDate(value.getDate() + amount);
  return value;
}

function calculateAge(dateOfBirth: Date) {
  const now = new Date();
  let age = now.getFullYear() - dateOfBirth.getFullYear();
  const month = now.getMonth() - dateOfBirth.getMonth();

  if (month < 0 || (month === 0 && now.getDate() < dateOfBirth.getDate())) {
    age -= 1;
  }

  return Math.max(0, age);
}
