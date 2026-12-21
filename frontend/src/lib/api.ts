import { clearToken, getToken, saveToken } from "./auth";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000/api";

// The backend rejects pageSize values above MAX_PAGE_SIZE (100).
export const MAX_PAGE_SIZE = 100;

export type AuthUser = {
  id: string;
  email: string;
  role: string;
  status: string;
  permissions?: string[];
  firstName?: string | null;
  lastName?: string | null;
  gender?: string | null;
  avatarUrl?: string | null;
};

export type LoginResult = {
  accessToken: string;
  user: AuthUser;
};

export type RegisterResult = {
  id: string;
  email: string;
  status: string;
  message: string;
};

export type RegisterInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  gender: string;
};

export type DashboardChartPoint = {
  date: string;
  label: string;
  value: number;
};

export type DashboardRevenuePoint = {
  date: string;
  label: string;
  collected: number;
  billed: number;
};

export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type PatientSummary = {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  age: number;
  gender: string;
  phone: string;
  address: string | null;
  photoUrl: string | null;
  createdAt: string;
};

export type PatientListResult = {
  items: PatientSummary[];
  meta: PaginationMeta;
};

export type PatientDocument = {
  id: string;
  fileName: string;
  fileType: string;
  uploadedAt: string;
};

export type PatientHistoryRecord = {
  id: string;
  diagnosis: string;
  treatment: string | null;
  createdAt: string;
  doctorName: string;
  doctorAvatarUrl: string | null;
  department: string;
  specialization: string;
  prescriptions: {
    id: string;
    status: string;
    statusLabel: string;
    notes: string | null;
    dispensedAt: string | null;
    dispensedBy: string | null;
    dispenseNotes: string | null;
    cancelledAt: string | null;
    cancelReason: string | null;
    total: number;
    items: {
      medicine: string;
      quantity: number;
      dosage: string;
      unitPrice: number;
      lineTotal: number;
    }[];
  }[];
};

export type PatientHistoryAppointment = {
  id: string;
  dateTime: string;
  status: string;
  statusLabel: string;
  reason: string | null;
  doctorName: string;
  doctorAvatarUrl: string | null;
  department: string;
  specialization: string;
};

export type PatientHistoryAdmission = {
  id: string;
  roomNumber: string;
  admissionDate: string;
  dischargeDate: string | null;
  status: string;
  statusLabel: string;
};

export type PatientHistoryLabTest = {
  id: string;
  testName: string;
  category: string;
  sampleType: string;
  priority: string;
  status: string;
  statusLabel: string;
  resultSummary: string | null;
  resultData: string | null;
  referenceRange: string | null;
  collectedAt: string | null;
  resultedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  doctorName: string;
  doctorAvatarUrl: string | null;
  department: string | null;
  specialization: string | null;
};

export type PatientHistory = {
  records?: PatientHistoryRecord[];
  appointments?: PatientHistoryAppointment[];
  admissions?: PatientHistoryAdmission[];
  labTests?: PatientHistoryLabTest[];
  totals?: {
    records?: number;
    appointments?: number;
    admissions?: number;
    labTests?: number;
  };
};

export type PatientDetail = PatientSummary & {
  history: PatientHistory | null;
  documents: PatientDocument[];
};

export type PatientWriteInput = {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  address?: string | null;
};

export type PatientListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  gender?: string;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
};

export type DepartmentSummary = {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  phone: string | null;
  doctorCount: number;
  employeeCount: number;
  createdAt: string;
  updatedAt: string;
};

export type DepartmentDoctor = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  status: string;
  specialization: string;
};

export type DepartmentDetail = DepartmentSummary & {
  doctors: DepartmentDoctor[];
};

export type DepartmentInput = {
  name: string;
  description?: string | null;
  location?: string | null;
  phone?: string | null;
};

export type DepartmentUpdateInput = {
  name?: string;
  description?: string | null;
  location?: string | null;
  phone?: string | null;
};

export type DoctorSchedule = {
  id: string;
  doctorId: string;
  dayOfWeek: number;
  dayName: string;
  startTime: string;
  endTime: string;
  slotMinutes: number;
  room: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DoctorSummary = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  email: string;
  phone: string | null;
  status: string;
  avatarUrl: string | null;
  gender: string | null;
  specialization: string;
  licenseNumber: string;
  consultationFee: number;
  bio: string | null;
  department: { id: string; name: string };
  scheduleCount: number;
  appointmentCount: number;
  medicalRecordCount: number;
  createdAt: string;
  updatedAt: string;
  schedules?: DoctorSchedule[];
};

export type DoctorDetail = DoctorSummary & {
  schedules: DoctorSchedule[];
};

export type DoctorListResult = {
  items: DoctorSummary[];
  meta: PaginationMeta;
};

export type DoctorListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  departmentId?: string;
  status?: string;
  withSchedules?: boolean;
  sortBy?: "name" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type DoctorCreateInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  gender: string;
  phone?: string | null;
  departmentId: string;
  specialization: string;
  licenseNumber: string;
  consultationFee?: number;
  bio?: string | null;
};

export type DoctorUpdateInput = {
  email?: string;
  firstName?: string;
  lastName?: string;
  gender?: string;
  phone?: string | null;
  departmentId?: string;
  specialization?: string;
  licenseNumber?: string;
  consultationFee?: number;
  bio?: string | null;
  status?: "ACTIVE" | "SUSPENDED";
};

export type DoctorScheduleInput = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  slotMinutes?: number;
  room?: string | null;
  isActive?: boolean;
};

export type DoctorScheduleUpdateInput = Partial<DoctorScheduleInput>;

export type AppointmentStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";

export type AppointmentPatient = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  dateOfBirth: string;
  age: number;
  gender: string;
  phone: string;
  photoUrl: string | null;
};

export type AppointmentDoctor = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  specialization: string;
  department: {
    id: string;
    name: string;
  };
};

export type Appointment = {
  id: string;
  dateTime: string;
  durationMinutes: number;
  status: AppointmentStatus;
  statusLabel: string;
  reason: string | null;
  room: string | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  recordId: string | null;
  patient: AppointmentPatient;
  doctor: AppointmentDoctor;
};

export type AppointmentListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  doctorId?: string;
  departmentId?: string;
  patientId?: string;
  status?: AppointmentStatus;
  date?: string;
  from?: string;
  to?: string;
  sortBy?: "dateTime" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type AppointmentListResult = {
  items: Appointment[];
  meta: PaginationMeta;
};

export type AppointmentAvailabilityQuery = {
  doctorId: string;
  date: string;
};

export type AppointmentAvailability = {
  doctor: {
    id: string;
    fullName: string;
    avatarUrl: string | null;
    specialization: string;
    department: {
      id: string;
      name: string;
    };
  };
  date: string;
  dayOfWeek: number;
  dayName: string;
  schedules: {
    id: string;
    startTime: string;
    endTime: string;
    slotMinutes: number;
    room: string | null;
  }[];
  slots: {
    start: string;
    end: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    room: string | null;
    scheduleId: string;
    available: boolean;
    state: "available" | "booked" | "past";
  }[];
};

export type AppointmentSummaryQuery = {
  date?: string;
};

export type AppointmentSummary = {
  date: string;
  day: {
    total: number;
    scheduled: number;
    completed: number;
    cancelled: number;
    noShow: number;
  };
  week: {
    start: string;
    end: string;
    days: {
      date: string;
      label: string;
      total: number;
      scheduled: number;
      completed: number;
      cancelled: number;
      noShow: number;
    }[];
  };
};

export type CreateAppointmentInput = {
  patientId: string;
  doctorId: string;
  dateTime: string;
  reason?: string;
};

export type UpdateAppointmentInput = {
  doctorId?: string;
  dateTime?: string;
  reason?: string | null;
};

export type UpdateAppointmentStatusInput = {
  status: Exclude<AppointmentStatus, "SCHEDULED">;
  reason?: string;
};

export type MedicalRecordStatus = "DRAFT" | "FINAL";

export type MedicalRecordPatient = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  dateOfBirth: string;
  age: number;
  gender: string;
  phone: string;
  photoUrl: string | null;
};

export type MedicalRecordDoctor = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  specialization: string;
  department: {
    id: string;
    name: string;
  };
};

export type MedicalRecordAppointment = {
  id: string;
  dateTime: string;
  status: AppointmentStatus;
  statusLabel: string;
};

export type MedicalRecordPrescriptionItem = {
  id: string;
  medicineId: string;
  medicine: string;
  quantity: number;
  dosage: string;
  unitPrice: number;
  lineTotal: number;
};

export type MedicalRecordPrescription = {
  id: string;
  status: string;
  statusLabel: string;
  notes: string | null;
  dispensedAt: string | null;
  dispensedBy: string | null;
  dispensedByAvatarUrl: string | null;
  dispenseNotes: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  items: MedicalRecordPrescriptionItem[];
  total: number;
};

export type MedicalRecord = {
  id: string;
  diagnosis: string;
  symptoms: string | null;
  treatment: string | null;
  notes: string | null;
  followUpDate: string | null;
  status: MedicalRecordStatus;
  statusLabel: string;
  createdAt: string;
  updatedAt: string;
  patient: MedicalRecordPatient;
  doctor: MedicalRecordDoctor;
  appointment: MedicalRecordAppointment | null;
  prescriptions: MedicalRecordPrescription[];
};

export type MedicalRecordListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  patientId?: string;
  doctorId?: string;
  status?: MedicalRecordStatus;
  from?: string;
  to?: string;
  sortBy?: "createdAt" | "followUpDate";
  sortOrder?: "asc" | "desc";
};

export type MedicalRecordListResult = {
  items: MedicalRecord[];
  meta: PaginationMeta;
};

export type MedicalRecordSummary = {
  total: number;
  today: number;
  week: number;
  prescriptions: number;
  patients: number;
};

export type PrescriptionItemInput = {
  medicineId: string;
  quantity: number;
  dosage: string;
};

export type MedicineOption = {
  id: string;
  name: string;
  stockQuantity: number;
};

export type CreateMedicalRecordInput = {
  patientId?: string;
  doctorId?: string;
  appointmentId?: string;
  diagnosis: string;
  symptoms?: string;
  treatment?: string;
  notes?: string;
  followUpDate?: string;
  status?: MedicalRecordStatus;
  prescriptions?: PrescriptionItemInput[];
};

export type UpdateMedicalRecordInput = {
  diagnosis?: string;
  symptoms?: string | null;
  treatment?: string | null;
  notes?: string | null;
  followUpDate?: string | null;
  status?: MedicalRecordStatus;
};

export type CreatePrescriptionInput = {
  notes?: string;
  items: PrescriptionItemInput[];
};

export type AdmissionStatus = "ADMITTED" | "DISCHARGED";

export type AdmissionPatient = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  dateOfBirth: string;
  age: number;
  gender: string;
  phone: string;
  photoUrl: string | null;
};

export type AdmissionWardRef = {
  id: string;
  name: string;
  type: WardType;
  typeLabel: string;
  floor: string | null;
  dailyRate: number;
};

export type AdmissionBedRef = {
  id: string;
  label: string;
};

export type AdmissionDoctorRef = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  specialization: string;
  department: string;
};

export type Admission = {
  id: string;
  status: AdmissionStatus;
  statusLabel: string;
  roomNumber: string;
  admissionDate: string;
  expectedDischargeDate: string | null;
  dischargeDate: string | null;
  dischargeSummary: string | null;
  billingAmount: number | null;
  stayDays: number;
  reason: string | null;
  notes: string | null;
  patient: AdmissionPatient;
  ward: AdmissionWardRef | null;
  bed: AdmissionBedRef | null;
  doctor: AdmissionDoctorRef | null;
};

export type AdmissionTransfer = {
  id: string;
  fromWardName: string | null;
  fromBedLabel: string | null;
  toWardName: string;
  toBedLabel: string;
  reason: string | null;
  transferredAt: string;
};

export type AdmissionObservation = {
  id: string;
  note: string;
  recordedAt: string;
  recordedByName: string;
  recordedByAvatarUrl: string | null;
};

export type AdmissionDetail = Admission & {
  transfers: AdmissionTransfer[];
  observations: AdmissionObservation[];
};

export type WardType =
  | "GENERAL"
  | "ICU"
  | "SURGICAL"
  | "MATERNITY"
  | "PAEDIATRIC"
  | "ISOLATION";

export type AdmissionSummary = {
  active: number;
  admittedToday: number;
  dischargesToday: number;
  beds: number;
  occupiedBeds: number;
  availableBeds: number;
  wards: number;
  occupancyRate: number;
};

export type AdmissionBedStatus = "OCCUPIED" | "AVAILABLE" | "INACTIVE";

export type AdmissionBed = {
  id: string;
  label: string;
  notes: string | null;
  isActive: boolean;
  status: AdmissionBedStatus;
  occupant: {
    admissionId: string;
    patient: AdmissionPatient;
  } | null;
};

export type WardSummary = {
  id: string;
  name: string;
  type: WardType;
  typeLabel: string;
  floor: string | null;
  description: string | null;
  dailyRate: number;
  isActive: boolean;
  bedCount: number;
  occupiedBeds: number;
  beds: AdmissionBed[];
  createdAt: string;
  updatedAt: string;
};

export type AdmissionBoard = {
  summary: AdmissionSummary;
  wards: WardSummary[];
  unassigned: {
    admissionId: string;
    patient: AdmissionPatient;
    wardName: string | null;
  }[];
};

export type WardListResult = {
  items: WardSummary[];
};

export type AdmissionListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: AdmissionStatus;
  wardId?: string;
  patientId?: string;
  sortBy?: "admissionDate" | "createdAt";
  sortOrder?: "asc" | "desc";
};

export type AdmissionListResult = {
  items: Admission[];
  meta: PaginationMeta;
};

export type CreateWardInput = {
  name: string;
  type: WardType;
  floor?: string;
  description?: string;
  dailyRate?: number;
};

export type UpdateWardInput = Partial<CreateWardInput> & {
  isActive?: boolean;
};

export type CreateBedInput = {
  label: string;
  notes?: string;
};

export type UpdateBedInput = {
  label?: string;
  notes?: string;
  isActive?: boolean;
};

export type CreateAdmissionInput = {
  patientId: string;
  wardId: string;
  bedId: string;
  doctorId?: string;
  reason?: string;
  notes?: string;
  admissionDate?: string;
  expectedDischargeDate?: string;
};

export type UpdateAdmissionInput = {
  doctorId?: string | null;
  reason?: string;
  notes?: string;
  expectedDischargeDate?: string | null;
};

export type TransferAdmissionInput = {
  wardId: string;
  bedId: string;
  reason?: string;
};

export type DischargeAdmissionInput = {
  dischargeDate?: string;
  dischargeSummary?: string;
  notes?: string;
};

export type LabStatus =
  | "REQUESTED"
  | "COLLECTED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "VERIFIED"
  | "CANCELLED";

export type LabPriority = "ROUTINE" | "URGENT" | "STAT";

export type LabCategory =
  | "HAEMATOLOGY"
  | "BIOCHEMISTRY"
  | "MICROBIOLOGY"
  | "SEROLOGY"
  | "URINALYSIS"
  | "IMAGING"
  | "CARDIOLOGY"
  | "HISTOPATHOLOGY"
  | "MOLECULAR";

export type LabSampleType =
  | "BLOOD"
  | "SERUM"
  | "PLASMA"
  | "URINE"
  | "STOOL"
  | "SPUTUM"
  | "SWAB"
  | "TISSUE"
  | "IMAGING"
  | "OTHER";

export type LabPatient = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  dateOfBirth: string;
  age: number;
  gender: string;
  phone: string;
  photoUrl: string | null;
};

export type LabDoctorRef = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  specialization: string;
  department: string;
};

export type LabCatalogRef = {
  id: string;
  name: string;
};

export type LabTest = {
  id: string;
  testName: string;
  category: LabCategory;
  categoryLabel: string;
  sampleType: LabSampleType;
  sampleTypeLabel: string;
  priority: LabPriority;
  priorityLabel: string;
  status: LabStatus;
  statusLabel: string;
  notes: string | null;
  resultSummary: string | null;
  resultData: string | null;
  referenceRange: string | null;
  price: number;
  collectedAt: string | null;
  resultedAt: string | null;
  verifiedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  patient: LabPatient;
  doctor: LabDoctorRef;
  catalog: LabCatalogRef | null;
  verifiedBy: string | null;
  verifiedByAvatarUrl: string | null;
};

export type LabSummary = {
  active: number;
  requested: number;
  collected: number;
  inProgress: number;
  awaitingVerification: number;
  releasedToday: number;
  stat: number;
  urgent: number;
  overdue: number;
  catalogSize: number;
};

export type LabWorklist = {
  summary: LabSummary;
  items: LabTest[];
  released: LabTest[];
};

export type LabTestListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: LabStatus;
  priority?: LabPriority;
  category?: LabCategory;
  patientId?: string;
  doctorId?: string;
  catalogId?: string;
  sortBy?: "createdAt" | "testName";
  sortOrder?: "asc" | "desc";
};

export type LabTestListResult = {
  items: LabTest[];
  meta: PaginationMeta;
};

export type LabCatalogEntry = {
  id: string;
  name: string;
  category: LabCategory;
  categoryLabel: string;
  sampleType: LabSampleType;
  sampleTypeLabel: string;
  price: number;
  turnaroundHours: number;
  referenceRange: string | null;
  description: string | null;
  isActive: boolean;
  testCount: number;
  createdAt: string;
  updatedAt: string;
};

export type LabCatalogResult = {
  items: LabCatalogEntry[];
};

export type CreateLabTestInput = {
  patientId: string;
  doctorId: string;
  catalogId?: string;
  testName?: string;
  category?: LabCategory;
  sampleType?: LabSampleType;
  priority?: LabPriority;
  notes?: string;
  price?: number;
  referenceRange?: string;
};

export type UpdateLabTestInput = {
  doctorId?: string;
  priority?: LabPriority;
  sampleType?: LabSampleType;
  notes?: string;
  referenceRange?: string;
};

export type CollectLabTestInput = {
  sampleType?: LabSampleType;
  notes?: string;
};

export type EnterLabResultInput = {
  resultSummary: string;
  resultData?: string;
  referenceRange?: string;
  notes?: string;
};

export type CancelLabTestInput = {
  reason: string;
};

export type CreateLabCatalogInput = {
  name: string;
  category: LabCategory;
  sampleType: LabSampleType;
  price?: number;
  turnaroundHours?: number;
  referenceRange?: string;
  description?: string;
};

export type UpdateLabCatalogInput = Partial<CreateLabCatalogInput> & {
  isActive?: boolean;
};

export type DashboardData = {
  generatedAt: string;
  patients: {
    total: number;
    thisMonth: number;
    registrations: DashboardChartPoint[];
    recent: {
      id: string;
      name: string;
      phone: string;
      gender: string;
      photoUrl: string | null;
      registeredAt: string;
    }[];
  } | null;
  appointments: {
    today: number;
    completedToday: number;
    upcomingToday: number;
    visits: DashboardChartPoint[];
    breakdown: {
      status: string;
      label: string;
      count: number;
    }[];
    schedule: {
      id: string;
      time: string;
      patientName: string;
      patientPhotoUrl: string | null;
      doctorName: string;
      doctorAvatarUrl: string | null;
      department: string;
      status: string;
      statusLabel: string;
      reason: string | null;
    }[];
  } | null;
  revenue: {
    today: number;
    month: number;
    outstanding: number;
    trend: DashboardRevenuePoint[];
    invoicesThisMonth: number;
    openInvoices: number;
    paymentMethods: {
      method: string;
      label: string;
      total: number;
      count: number;
    }[];
    categories: {
      category: string;
      label: string;
      total: number;
      count: number;
    }[];
    recentPayments: {
      id: string;
      invoiceId: string;
      invoiceNumber: string;
      patientName: string;
      patientPhotoUrl: string | null;
      amount: number;
      method: string;
      methodLabel: string;
      paidAt: string;
    }[];
  } | null;
  laboratory: {
    pending: number;
    inProgress: number;
    completedToday: number;
    awaitingVerification: number;
    urgentPending: number;
    statusBreakdown: {
      status: string;
      label: string;
      count: number;
    }[];
    trend: {
      date: string;
      label: string;
      requested: number;
      released: number;
    }[];
    queue: {
      id: string;
      testName: string;
      patientName: string;
      patientPhotoUrl: string | null;
      status: string;
      statusLabel: string;
      requestedAt: string;
    }[];
  } | null;
  pharmacy: {
    alertCount: number;
    lowStock: number;
    expiringSoon: number;
    totalMedicines: number;
    healthyStock: number;
    prescriptionsPending: number;
    dispensedToday: number;
    stockHealth: {
      key: string;
      label: string;
      count: number;
    }[];
    dispensingTrend: {
      date: string;
      label: string;
      dispensed: number;
    }[];
    pendingPrescriptions: {
      id: string;
      patientName: string;
      patientPhotoUrl: string | null;
      doctorName: string;
      itemCount: number;
      itemsSummary: string;
      notes: string | null;
      createdAt: string;
    }[];
    items: {
      id: string;
      name: string;
      stock: number;
      expiryDate: string;
      severity: "expired" | "out-of-stock" | "critical" | "expiring" | "low";
      severityLabel: string;
    }[];
  } | null;
  records: {
    thisMonth: number;
    recent: {
      id: string;
      patientName: string;
      patientPhotoUrl: string | null;
      diagnosis: string;
      createdAt: string;
    }[];
  } | null;
  admissions: {
    active: number;
    admittedToday: number;
    dischargesToday: number;
    beds: number;
    occupiedBeds: number;
    availableBeds: number;
    occupancyRate: number;
    wards: {
      id: string;
      name: string;
      totalBeds: number;
      occupiedBeds: number;
      availableBeds: number;
      occupancyRate: number;
    }[];
    inpatients: {
      id: string;
      patientName: string;
      patientPhotoUrl: string | null;
      wardName: string | null;
      bedLabel: string | null;
      roomNumber: string;
      doctorName: string | null;
      admissionDate: string;
      expectedDischargeDate: string | null;
      status: string;
    }[];
  } | null;
};

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function errorMessage(data: unknown): string {
  if (data && typeof data === "object" && "message" in data) {
    const message = (data as { message?: unknown }).message;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(", ");
  }
  return "Something went wrong. Please try again.";
}

function requestHeaders(options: RequestInit, token?: string): Headers {
  const headers = new Headers(options.headers);
  const isFormData =
    typeof FormData !== "undefined" && options.body instanceof FormData;

  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return headers;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    cache: "no-store",
    ...options,
    credentials: "include",
    headers: requestHeaders(options),
  });

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, errorMessage(data));
  }

  return data as T;
}

let refreshPromise: Promise<LoginResult> | null = null;

function refreshSession(): Promise<LoginResult> {
  if (!refreshPromise) {
    refreshPromise = apiFetch<LoginResult>("/auth/refresh", {
      method: "POST",
    })
      .then((result) => {
        saveToken(result.accessToken);
        return result;
      })
      .catch((error) => {
        clearToken();
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

async function authorizedResponse(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  let token = getToken();

  if (!token) {
    const session = await refreshSession();
    token = session.accessToken;
  }

  const send = (accessToken: string) =>
    fetch(`${API_URL}${path}`, {
      cache: "no-store",
      ...options,
      credentials: "include",
      headers: requestHeaders(options, accessToken),
    });

  let response = await send(token);

  if (response.status !== 401) {
    return response;
  }

  const session = await refreshSession();
  response = await send(session.accessToken);

  return response;
}

async function authorizedFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await authorizedResponse(path, options);
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, errorMessage(data));
  }

  return data as T;
}

async function authorizedBlobFetch(
  path: string,
  options: RequestInit = {},
): Promise<Blob> {
  const response = await authorizedResponse(path, options);

  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    throw new ApiError(response.status, errorMessage(data));
  }

  return response.blob();
}

export function registerRequest(input: RegisterInput) {
  return apiFetch<RegisterResult>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginRequest(
  email: string,
  password: string,
  rememberMe = false,
) {
  return apiFetch<LoginResult>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password, rememberMe }),
  });
}

export function meRequest() {
  return authorizedFetch<AuthUser>("/auth/me");
}

export function dashboardRequest() {
  return authorizedFetch<DashboardData>("/dashboard");
}

export function logoutRequest() {
  return apiFetch<{ success: boolean }>("/auth/logout", {
    method: "POST",
  });
}

export function changePasswordRequest(
  currentPassword: string,
  newPassword: string,
) {
  return authorizedFetch<{ message: string }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export type ProfileUpdateInput = {
  firstName?: string;
  lastName?: string;
  gender?: string;
};

export function updateProfileRequest(input: ProfileUpdateInput) {
  return authorizedFetch<AuthUser>("/auth/profile", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function uploadAvatarRequest(file: File) {
  const body = new FormData();
  body.append("file", file);

  return authorizedFetch<AuthUser>("/auth/avatar", {
    method: "POST",
    body,
  });
}

export function removeAvatarRequest() {
  return authorizedFetch<AuthUser>("/auth/avatar", { method: "DELETE" });
}

export function uploadPatientPhotoRequest(id: string, file: File) {
  const body = new FormData();
  body.append("file", file);

  return authorizedFetch<PatientSummary>(
    `/patients/${encodeURIComponent(id)}/photo`,
    { method: "POST", body },
  );
}

export function removePatientPhotoRequest(id: string) {
  return authorizedFetch<PatientSummary>(
    `/patients/${encodeURIComponent(id)}/photo`,
    { method: "DELETE" },
  );
}

export function uploadDoctorAvatarRequest(id: string, file: File) {
  const body = new FormData();
  body.append("file", file);

  return authorizedFetch<DoctorDetail>(
    `/doctors/${encodeURIComponent(id)}/avatar`,
    { method: "POST", body },
  );
}

export function removeDoctorAvatarRequest(id: string) {
  return authorizedFetch<DoctorDetail>(
    `/doctors/${encodeURIComponent(id)}/avatar`,
    { method: "DELETE" },
  );
}

export function patientsRequest(query: PatientListQuery = {}) {
  const params = new URLSearchParams();

  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.gender) params.set("gender", query.gender);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  const search = params.toString();

  return authorizedFetch<PatientListResult>(
    `/patients${search ? `?${search}` : ""}`,
  );
}

export function patientRequest(id: string) {
  return authorizedFetch<PatientDetail>(`/patients/${encodeURIComponent(id)}`);
}

export function createPatientRequest(input: PatientWriteInput) {
  return authorizedFetch<PatientSummary>("/patients", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updatePatientRequest(
  id: string,
  input: Partial<PatientWriteInput>,
) {
  return authorizedFetch<PatientSummary>(
    `/patients/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function deletePatientRequest(id: string) {
  return authorizedFetch<{ id: string; message: string }>(
    `/patients/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export function uploadPatientDocumentRequest(id: string, file: File) {
  const body = new FormData();
  body.append("file", file);

  return authorizedFetch<PatientDocument>(
    `/patients/${encodeURIComponent(id)}/documents`,
    {
      method: "POST",
      body,
    },
  );
}

export function downloadPatientDocumentRequest(
  patientId: string,
  documentId: string,
) {
  return authorizedBlobFetch(
    `/patients/${encodeURIComponent(patientId)}/documents/${encodeURIComponent(documentId)}`,
  );
}

export function deletePatientDocumentRequest(
  patientId: string,
  documentId: string,
) {
  return authorizedFetch<{ id: string; success: boolean }>(
    `/patients/${encodeURIComponent(patientId)}/documents/${encodeURIComponent(documentId)}`,
    { method: "DELETE" },
  );
}

export function departmentsRequest() {
  return authorizedFetch<{ items: DepartmentSummary[] }>("/departments");
}

export function departmentRequest(id: string) {
  return authorizedFetch<DepartmentDetail>(
    `/departments/${encodeURIComponent(id)}`,
  );
}

export function createDepartmentRequest(input: DepartmentInput) {
  return authorizedFetch<DepartmentSummary>("/departments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateDepartmentRequest(
  id: string,
  input: DepartmentUpdateInput,
) {
  return authorizedFetch<DepartmentSummary>(
    `/departments/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function deleteDepartmentRequest(id: string) {
  return authorizedFetch<{ id: string; success: boolean }>(
    `/departments/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export function doctorsRequest(query: DoctorListQuery = {}) {
  const params = new URLSearchParams();

  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.departmentId) params.set("departmentId", query.departmentId);
  if (query.status) params.set("status", query.status);
  if (query.withSchedules) params.set("withSchedules", "true");
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  const search = params.toString();

  return authorizedFetch<DoctorListResult>(
    `/doctors${search ? `?${search}` : ""}`,
  );
}

export function doctorRequest(id: string) {
  return authorizedFetch<DoctorDetail>(`/doctors/${encodeURIComponent(id)}`);
}

export function createDoctorRequest(input: DoctorCreateInput) {
  return authorizedFetch<DoctorDetail>("/doctors", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateDoctorRequest(id: string, input: DoctorUpdateInput) {
  return authorizedFetch<DoctorDetail>(`/doctors/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function createDoctorScheduleRequest(
  doctorId: string,
  input: DoctorScheduleInput,
) {
  return authorizedFetch<DoctorSchedule>(
    `/doctors/${encodeURIComponent(doctorId)}/schedules`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function updateDoctorScheduleRequest(
  doctorId: string,
  scheduleId: string,
  input: DoctorScheduleUpdateInput,
) {
  return authorizedFetch<DoctorSchedule>(
    `/doctors/${encodeURIComponent(doctorId)}/schedules/${encodeURIComponent(scheduleId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function deleteDoctorScheduleRequest(
  doctorId: string,
  scheduleId: string,
) {
  return authorizedFetch<{ id: string; success: boolean }>(
    `/doctors/${encodeURIComponent(doctorId)}/schedules/${encodeURIComponent(scheduleId)}`,
    { method: "DELETE" },
  );
}

export function appointmentsRequest(query: AppointmentListQuery = {}) {
  const params = new URLSearchParams();

  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.doctorId) params.set("doctorId", query.doctorId);
  if (query.departmentId) params.set("departmentId", query.departmentId);
  if (query.patientId) params.set("patientId", query.patientId);
  if (query.status) params.set("status", query.status);
  if (query.date) params.set("date", query.date);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  const search = params.toString();

  return authorizedFetch<AppointmentListResult>(
    `/appointments${search ? `?${search}` : ""}`,
  );
}

export function appointmentRequest(id: string) {
  return authorizedFetch<Appointment>(`/appointments/${encodeURIComponent(id)}`);
}

export function appointmentAvailabilityRequest(query: AppointmentAvailabilityQuery) {
  const params = new URLSearchParams();
  params.set("doctorId", query.doctorId);
  params.set("date", query.date);

  return authorizedFetch<AppointmentAvailability>(
    `/appointments/availability?${params.toString()}`,
  );
}

export function appointmentSummaryRequest(query: AppointmentSummaryQuery = {}) {
  const params = new URLSearchParams();
  if (query.date) params.set("date", query.date);

  return authorizedFetch<AppointmentSummary>(
    `/appointments/summary?${params.toString()}`,
  );
}

export function createAppointmentRequest(input: CreateAppointmentInput) {
  return authorizedFetch<Appointment>("/appointments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function rescheduleAppointmentRequest(
  id: string,
  input: UpdateAppointmentInput,
) {
  return authorizedFetch<Appointment>(
    `/appointments/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function updateAppointmentStatusRequest(
  id: string,
  input: UpdateAppointmentStatusInput,
) {
  return authorizedFetch<Appointment>(
    `/appointments/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function recordsRequest(query: MedicalRecordListQuery = {}) {
  const params = new URLSearchParams();

  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.patientId) params.set("patientId", query.patientId);
  if (query.doctorId) params.set("doctorId", query.doctorId);
  if (query.status) params.set("status", query.status);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  const search = params.toString();

  return authorizedFetch<MedicalRecordListResult>(
    `/records${search ? `?${search}` : ""}`,
  );
}

export function recordRequest(id: string) {
  return authorizedFetch<MedicalRecord>(`/records/${encodeURIComponent(id)}`);
}

export function recordSummaryRequest() {
  return authorizedFetch<MedicalRecordSummary>("/records/summary");
}

export function medicineOptionsRequest() {
  return authorizedFetch<{ items: MedicineOption[] }>("/records/medicines");
}

export function createRecordRequest(input: CreateMedicalRecordInput) {
  return authorizedFetch<MedicalRecord>("/records", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateRecordRequest(
  id: string,
  input: UpdateMedicalRecordInput,
) {
  return authorizedFetch<MedicalRecord>(
    `/records/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function addPrescriptionRequest(
  id: string,
  input: CreatePrescriptionInput,
) {
  return authorizedFetch<Prescription>(
    `/records/${encodeURIComponent(id)}/prescriptions`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function admissionsRequest(query: AdmissionListQuery = {}) {
  const params = new URLSearchParams();

  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status) params.set("status", query.status);
  if (query.wardId) params.set("wardId", query.wardId);
  if (query.patientId) params.set("patientId", query.patientId);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  const search = params.toString();

  return authorizedFetch<AdmissionListResult>(
    `/admissions${search ? `?${search}` : ""}`,
  );
}

export function admissionRequest(id: string) {
  return authorizedFetch<AdmissionDetail>(
    `/admissions/${encodeURIComponent(id)}`,
  );
}

export function admissionSummaryRequest() {
  return authorizedFetch<AdmissionSummary>("/admissions/summary");
}

export function admissionBoardRequest() {
  return authorizedFetch<AdmissionBoard>("/admissions/board");
}

export function wardsRequest() {
  return authorizedFetch<WardListResult>("/admissions/wards");
}

export function createWardRequest(input: CreateWardInput) {
  return authorizedFetch<WardSummary>("/admissions/wards", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateWardRequest(id: string, input: UpdateWardInput) {
  return authorizedFetch<WardSummary>(
    `/admissions/wards/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function deleteWardRequest(id: string) {
  return authorizedFetch<{ id: string; success: boolean }>(
    `/admissions/wards/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export function addBedRequest(wardId: string, input: CreateBedInput) {
  return authorizedFetch<AdmissionBed>(
    `/admissions/wards/${encodeURIComponent(wardId)}/beds`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function updateBedRequest(id: string, input: UpdateBedInput) {
  return authorizedFetch<AdmissionBed>(
    `/admissions/beds/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function deleteBedRequest(id: string) {
  return authorizedFetch<{ id: string; success: boolean }>(
    `/admissions/beds/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export function createAdmissionRequest(input: CreateAdmissionInput) {
  return authorizedFetch<AdmissionDetail>("/admissions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAdmissionRequest(
  id: string,
  input: UpdateAdmissionInput,
) {
  return authorizedFetch<AdmissionDetail>(
    `/admissions/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function transferAdmissionRequest(
  id: string,
  input: TransferAdmissionInput,
) {
  return authorizedFetch<AdmissionDetail>(
    `/admissions/${encodeURIComponent(id)}/transfer`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function dischargeAdmissionRequest(
  id: string,
  input: DischargeAdmissionInput,
) {
  return authorizedFetch<AdmissionDetail>(
    `/admissions/${encodeURIComponent(id)}/discharge`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function addAdmissionNoteRequest(id: string, note: string) {
  return authorizedFetch<AdmissionObservation>(
    `/admissions/${encodeURIComponent(id)}/notes`,
    {
      method: "POST",
      body: JSON.stringify({ note }),
    },
  );
}

export function labTestsRequest(query: LabTestListQuery = {}) {
  const params = new URLSearchParams();

  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status) params.set("status", query.status);
  if (query.priority) params.set("priority", query.priority);
  if (query.category) params.set("category", query.category);
  if (query.patientId) params.set("patientId", query.patientId);
  if (query.doctorId) params.set("doctorId", query.doctorId);
  if (query.catalogId) params.set("catalogId", query.catalogId);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  const search = params.toString();

  return authorizedFetch<LabTestListResult>(
    `/laboratory${search ? `?${search}` : ""}`,
  );
}

export function labWorklistRequest() {
  return authorizedFetch<LabWorklist>("/laboratory/worklist");
}

export function labSummaryRequest() {
  return authorizedFetch<LabSummary>("/laboratory/summary");
}

export function labTestRequest(id: string) {
  return authorizedFetch<LabTest>(`/laboratory/${encodeURIComponent(id)}`);
}

export function createLabTestRequest(input: CreateLabTestInput) {
  return authorizedFetch<LabTest>("/laboratory", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateLabTestRequest(id: string, input: UpdateLabTestInput) {
  return authorizedFetch<LabTest>(`/laboratory/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function collectLabTestRequest(id: string, input: CollectLabTestInput) {
  return authorizedFetch<LabTest>(
    `/laboratory/${encodeURIComponent(id)}/collect`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function processLabTestRequest(id: string) {
  return authorizedFetch<LabTest>(
    `/laboratory/${encodeURIComponent(id)}/process`,
    { method: "POST" },
  );
}

export function enterLabResultRequest(id: string, input: EnterLabResultInput) {
  return authorizedFetch<LabTest>(
    `/laboratory/${encodeURIComponent(id)}/result`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function verifyLabTestRequest(id: string) {
  return authorizedFetch<LabTest>(
    `/laboratory/${encodeURIComponent(id)}/verify`,
    { method: "POST" },
  );
}

export function cancelLabTestRequest(id: string, input: CancelLabTestInput) {
  return authorizedFetch<LabTest>(
    `/laboratory/${encodeURIComponent(id)}/cancel`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function labCatalogRequest() {
  return authorizedFetch<LabCatalogResult>("/laboratory/catalog");
}

export function createLabCatalogRequest(input: CreateLabCatalogInput) {
  return authorizedFetch<LabCatalogEntry>("/laboratory/catalog", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateLabCatalogRequest(
  id: string,
  input: UpdateLabCatalogInput,
) {
  return authorizedFetch<LabCatalogEntry>(
    `/laboratory/catalog/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function deleteLabCatalogRequest(id: string) {
  return authorizedFetch<{ id: string; success: boolean }>(
    `/laboratory/catalog/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

// Pharmacy types
export type MedicineCategory =
  | "ANALGESIC"
  | "ANTIBIOTIC"
  | "ANTIDIABETIC"
  | "CARDIOVASCULAR"
  | "RESPIRATORY"
  | "GASTROINTESTINAL"
  | "ANTIHISTAMINE"
  | "HORMONE"
  | "DIURETIC"
  | "NSAID"
  | "VITAMIN"
  | "DERMATOLOGY"
  | "OTHER";

export type MedicineForm =
  | "TABLET"
  | "CAPSULE"
  | "SYRUP"
  | "SUSPENSION"
  | "INJECTION"
  | "INHALER"
  | "CREAM"
  | "OINTMENT"
  | "DROPS"
  | "SUPPOSITORY"
  | "OTHER";

export type MedicineUnit =
  | "tablet"
  | "capsule"
  | "bottle"
  | "vial"
  | "ampoule"
  | "inhaler"
  | "tube"
  | "sachet";

export type MedicineStockStatus =
  | "IN_STOCK"
  | "LOW"
  | "CRITICAL"
  | "OUT_OF_STOCK"
  | "EXPIRING"
  | "EXPIRED"
  | "INACTIVE";

export type PrescriptionStatus = "PENDING" | "DISPENSED" | "CANCELLED";

export type StockMovementType =
  | "RECEIVED"
  | "DISPENSED"
  | "ADJUSTED"
  | "RETURNED";

export type Medicine = {
  id: string;
  name: string;
  category: MedicineCategory;
  categoryLabel: string;
  form: MedicineForm;
  formLabel: string;
  strength: string | null;
  unit: MedicineUnit;
  batchNumber: string | null;
  supplier: string | null;
  location: string | null;
  description: string | null;
  stockQuantity: number;
  price: number;
  value: number;
  expiryDate: string;
  isActive: boolean;
  stockStatus: MedicineStockStatus;
  stockStatusLabel: string;
  prescriptionCount: number;
  movementCount: number;
  createdAt: string;
  updatedAt: string;
};

export type MedicineDetail = Medicine & {
  movements: {
    id: string;
    type: StockMovementType;
    typeLabel: string;
    quantity: number;
    balanceAfter: number;
    reason: string | null;
    reference: string | null;
    createdAt: string;
    createdBy: string;
    createdByAvatarUrl: string | null;
  }[];
};

export type MedicineSummary = {
  totalMedicines: number;
  activeMedicines: number;
  lowStock: number;
  criticalStock: number;
  outOfStock: number;
  expiringSoon: number;
  expired: number;
  stockValue: number;
  pendingPrescriptions: number;
  dispensedToday: number;
};

export type MedicineListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: MedicineCategory;
  stockStatus?: MedicineStockStatus;
  supplier?: string;
  sortBy?: "name" | "stockQuantity" | "expiryDate" | "price" | "updatedAt";
  sortOrder?: "asc" | "desc";
};

export type MedicineListResult = {
  items: Medicine[];
  meta: PaginationMeta;
};

export type CreateMedicineInput = {
  name: string;
  category: MedicineCategory;
  form: MedicineForm;
  strength?: string | null;
  unit: MedicineUnit;
  batchNumber?: string | null;
  supplier?: string | null;
  location?: string | null;
  description?: string | null;
  stockQuantity?: number;
  price: number;
  expiryDate: string;
  isActive?: boolean;
};

export type UpdateMedicineInput = Partial<CreateMedicineInput>;

export type AdjustStockInput = {
  quantity: number;
  reason: string;
};

export type PrescriptionItem = {
  id: string;
  medicineId: string;
  medicineName: string;
  category: MedicineCategory;
  categoryLabel: string;
  form: MedicineForm;
  formLabel: string;
  strength: string | null;
  unit: MedicineUnit;
  quantity: number;
  dosage: string;
  unitPrice: number;
  lineTotal: number;
  stockQuantity: number;
  isActive: boolean;
  expired: boolean;
};

export type PrescriptionPatient = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  dateOfBirth: string;
  age: number;
  gender: string;
  phone: string;
  photoUrl: string | null;
};

export type PrescriptionDoctor = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  specialization: string;
  department: string;
};

export type PrescriptionRecord = {
  id: string;
  diagnosis: string;
  createdAt: string;
};

export type PrescriptionDispensedBy = {
  fullName: string;
};

export type Prescription = {
  id: string;
  status: PrescriptionStatus;
  statusLabel: string;
  notes: string | null;
  dispenseNotes: string | null;
  createdAt: string;
  dispensedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  dispensedBy: string | null;
  dispensedByAvatarUrl: string | null;
  record: PrescriptionRecord;
  patient: PrescriptionPatient;
  doctor: PrescriptionDoctor;
  items: PrescriptionItem[];
  itemCount: number;
  totalQuantity: number;
  total: number;
};

export type PrescriptionWorklist = {
  summary: MedicineSummary;
  queue: Prescription[];
  dispensed: Prescription[];
  alerts: {
    id: string;
    name: string;
    category: MedicineCategory;
    categoryLabel: string;
    form: MedicineForm;
    formLabel: string;
    strength: string | null;
    unit: MedicineUnit;
    batchNumber: string | null;
    stockQuantity: number;
    price: number;
    expiryDate: string;
    stockStatus: MedicineStockStatus;
    stockStatusLabel: string;
  }[];
};

export type PrescriptionListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: PrescriptionStatus;
  patientId?: string;
  doctorId?: string;
  sortBy?: "createdAt" | "dispensedAt";
  sortOrder?: "asc" | "desc";
};

export type PrescriptionListResult = {
  items: Prescription[];
  meta: PaginationMeta;
};

export type DispensePrescriptionInput = {
  notes?: string | null;
};

export type CancelPrescriptionInput = {
  reason: string;
};

// Pharmacy API request functions
export function pharmacySummaryRequest() {
  return authorizedFetch<MedicineSummary>("/pharmacy/summary");
}

export function pharmacyWorklistRequest() {
  return authorizedFetch<PrescriptionWorklist>("/pharmacy/worklist");
}

export function medicinesRequest(query: MedicineListQuery = {}) {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search) params.set("search", query.search);
  if (query.category) params.set("category", query.category);
  if (query.stockStatus) params.set("stockStatus", query.stockStatus);
  if (query.supplier) params.set("supplier", query.supplier);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);
  return authorizedFetch<MedicineListResult>(
    `/pharmacy/medicines?${params.toString()}`,
  );
}

export function medicineRequest(id: string) {
  return authorizedFetch<MedicineDetail>(
    `/pharmacy/medicines/${encodeURIComponent(id)}`,
  );
}

export function createMedicineRequest(input: CreateMedicineInput) {
  return authorizedFetch<MedicineDetail>("/pharmacy/medicines", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateMedicineRequest(id: string, input: UpdateMedicineInput) {
  return authorizedFetch<MedicineDetail>(
    `/pharmacy/medicines/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function deleteMedicineRequest(id: string) {
  return authorizedFetch<{ id: string; deleted: boolean }>(
    `/pharmacy/medicines/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

export function adjustStockRequest(id: string, input: AdjustStockInput) {
  return authorizedFetch<MedicineDetail>(
    `/pharmacy/medicines/${encodeURIComponent(id)}/stock`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function prescriptionsRequest(query: PrescriptionListQuery = {}) {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search) params.set("search", query.search);
  if (query.status) params.set("status", query.status);
  if (query.patientId) params.set("patientId", query.patientId);
  if (query.doctorId) params.set("doctorId", query.doctorId);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);
  return authorizedFetch<PrescriptionListResult>(
    `/pharmacy/prescriptions?${params.toString()}`,
  );
}

export function prescriptionRequest(id: string) {
  return authorizedFetch<Prescription>(
    `/pharmacy/prescriptions/${encodeURIComponent(id)}`,
  );
}

export function dispensePrescriptionRequest(
  id: string,
  input: DispensePrescriptionInput,
) {
  return authorizedFetch<Prescription>(
    `/pharmacy/prescriptions/${encodeURIComponent(id)}/dispense`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export function cancelPrescriptionRequest(
  id: string,
  input: CancelPrescriptionInput,
) {
  return authorizedFetch<Prescription>(
    `/pharmacy/prescriptions/${encodeURIComponent(id)}/cancel`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

// ---------------------------------------------------------------------------
// Billing
// ---------------------------------------------------------------------------

export type InvoiceStatus = "UNPAID" | "PAID" | "CANCELLED";

export type InvoiceCategory =
  | "CONSULTATION"
  | "LABORATORY"
  | "PHARMACY"
  | "ADMISSION"
  | "OTHER";

export type PaymentMethod = "CASH" | "CARD" | "BANK_TRANSFER" | "INSURANCE";

export type BillingSummary = {
  totalInvoiced: number;
  totalCollected: number;
  outstandingAmount: number;
  unpaidCount: number;
  paidCount: number;
};

export type InvoiceSummary = {
  id: string;
  invoiceNumber: string;
  patient: { id: string; fullName: string; photoUrl: string | null };
  status: InvoiceStatus;
  statusLabel: string;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
};

export type InvoiceItem = {
  id: string;
  description: string;
  category: InvoiceCategory;
  categoryLabel: string;
  quantity: number;
  unitPrice: number;
  amount: number;
  sourceType: string | null;
  sourceId: string | null;
};

export type InvoicePayment = {
  id: string;
  amount: number;
  paymentMethod: PaymentMethod;
  paymentMethodLabel: string;
  reference: string | null;
  paidAt: string;
};

export type InvoiceDetail = InvoiceSummary & {
  cancelledAt: string | null;
  createdBy: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl: string | null;
  } | null;
  items: InvoiceItem[];
  payments: InvoicePayment[];
};

export type InvoiceListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: InvoiceStatus;
  patientId?: string;
  sortOrder?: "asc" | "desc";
};

export type InvoiceListResult = {
  items: InvoiceSummary[];
  meta: PaginationMeta;
};

export type CreateInvoiceItemInput = {
  description: string;
  category?: InvoiceCategory;
  quantity?: number;
  unitPrice: number;
};

export type CreateInvoiceInput = {
  patientId: string;
  items?: CreateInvoiceItemInput[];
  sources?: {
    appointmentId?: string;
    labOrderId?: string;
    prescriptionId?: string;
    admissionId?: string;
  };
};

export type RecordPaymentInput = {
  amount: number;
  paymentMethod: PaymentMethod;
  reference?: string;
};

export function billingSummaryRequest() {
  return authorizedFetch<BillingSummary>("/billing/summary");
}

export function invoicesRequest(query: InvoiceListQuery = {}) {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status) params.set("status", query.status);
  if (query.patientId) params.set("patientId", query.patientId);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);
  return authorizedFetch<InvoiceListResult>(
    `/billing/invoices${params.toString() ? `?${params.toString()}` : ""}`,
  );
}

export function invoiceRequest(id: string) {
  return authorizedFetch<InvoiceDetail>(
    `/billing/invoices/${encodeURIComponent(id)}`,
  );
}

export function createInvoiceRequest(input: CreateInvoiceInput) {
  return authorizedFetch<InvoiceDetail>("/billing/invoices", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function recordPaymentRequest(id: string, input: RecordPaymentInput) {
  return authorizedFetch<InvoiceDetail>(
    `/billing/invoices/${encodeURIComponent(id)}/payments`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export function cancelInvoiceRequest(id: string) {
  return authorizedFetch<InvoiceDetail>(
    `/billing/invoices/${encodeURIComponent(id)}/cancel`,
    { method: "PATCH" },
  );
}

export type ReportKind =
  | "patients"
  | "appointments"
  | "revenue"
  | "laboratory"
  | "pharmacy"
  | "staff";

export type ReportValueFormat = "number" | "currency" | "percent" | "hours";

export type ReportSummaryItem = {
  key: string;
  label: string;
  value: number;
  format: ReportValueFormat;
};

export type ReportColumn = {
  key: string;
  label: string;
  format: ReportValueFormat | "text";
  align?: "right";
};

export type ReportBreakdown = {
  title: string;
  subtitle?: string;
  columns: ReportColumn[];
  rows: Record<string, string | number>[];
};

export type ReportSeries = {
  title: string;
  metrics: { key: string; label: string; format: ReportValueFormat }[];
  points: { date: string; label: string; values: Record<string, number> }[];
};

export type ReportPayload = {
  kind: ReportKind;
  title: string;
  description: string;
  generatedAt: string;
  period: { from: string; to: string; days: number };
  summary: ReportSummaryItem[];
  series: ReportSeries | null;
  breakdowns: ReportBreakdown[];
};

export type ReportsOverview = {
  generatedAt: string;
  period: { from: string; to: string; days: number };
  sections: {
    kind: ReportKind;
    title: string;
    description: string;
    href: string;
    headline: ReportSummaryItem[];
  }[];
};

export type ReportQuery = {
  from?: string;
  to?: string;
};

function reportQueryString(query: ReportQuery) {
  const params = new URLSearchParams();
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export function reportsOverviewRequest(query: ReportQuery = {}) {
  return authorizedFetch<ReportsOverview>(
    `/reports/overview${reportQueryString(query)}`,
  );
}

export function reportRequest(kind: ReportKind, query: ReportQuery = {}) {
  return authorizedFetch<ReportPayload>(
    `/reports/${kind}${reportQueryString(query)}`,
  );
}

export type AdminUserStatus = "PENDING" | "ACTIVE" | "SUSPENDED";

export type AdminRole = {
  id: string;
  name: string;
  description: string | null;
  userCount: number;
  permissionCount: number;
  permissions: string[];
  assignable: boolean;
};

export type AdminUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  gender: string | null;
  avatarUrl: string | null;
  status: AdminUserStatus | string;
  statusLabel: string;
  role: { id: string; name: string; description: string | null };
  isDoctor: boolean;
  isEmployee: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminUserListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: string;
  status?: AdminUserStatus;
  sortBy?: "createdAt" | "email" | "firstName" | "status";
  sortOrder?: "asc" | "desc";
};

export type AdminUserListResult = {
  items: AdminUser[];
  meta: PaginationMeta;
};

export type AdminUserSummary = {
  total: number;
  active: number;
  pending: number;
  suspended: number;
  roles: number;
};

export type AdminRolesResult = {
  items: AdminRole[];
};

export type CreateAdminUserInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  gender?: string;
  roleName: string;
};

export type UpdateAdminUserInput = {
  firstName?: string;
  lastName?: string;
  gender?: string | null;
  roleName?: string;
};

export function adminUsersRequest(query: AdminUserListQuery = {}) {
  const params = new URLSearchParams();

  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.role) params.set("role", query.role);
  if (query.status) params.set("status", query.status);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  const search = params.toString();
  return authorizedFetch<AdminUserListResult>(
    `/users${search ? `?${search}` : ""}`,
  );
}

export function adminUserSummaryRequest() {
  return authorizedFetch<AdminUserSummary>("/users/summary");
}

export function adminRolesRequest() {
  return authorizedFetch<AdminRolesResult>("/users/roles");
}

export function createAdminUserRequest(input: CreateAdminUserInput) {
  return authorizedFetch<AdminUser>("/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAdminUserRequest(
  id: string,
  input: UpdateAdminUserInput,
) {
  return authorizedFetch<AdminUser>(`/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function updateAdminUserStatusRequest(
  id: string,
  status: "ACTIVE" | "SUSPENDED",
) {
  return authorizedFetch<AdminUser>(
    `/users/${encodeURIComponent(id)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );
}

export function resetAdminUserPasswordRequest(
  id: string,
  newPassword: string,
) {
  return authorizedFetch<{ id: string; message: string }>(
    `/users/${encodeURIComponent(id)}/reset-password`,
    {
      method: "POST",
      body: JSON.stringify({ newPassword }),
    },
  );
}

export function deleteAdminUserRequest(id: string) {
  return authorizedFetch<{ id: string; message: string }>(
    `/users/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );
}

export type AuditLogEntry = {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  timestamp: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    avatarUrl: string | null;
    role: string;
  };
};

export type AuditLogListQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  action?: string;
  entity?: string;
  from?: string;
  to?: string;
  sortOrder?: "asc" | "desc";
};

export type AuditLogListResult = {
  items: AuditLogEntry[];
  meta: PaginationMeta;
};

export type AuditLogOverview = {
  total: number;
  today: number;
  last7Days: number;
  distinctActors: number;
  actions: string[];
  entities: string[];
  latestAt: string | null;
};

export function auditLogsRequest(query: AuditLogListQuery = {}) {
  const params = new URLSearchParams();

  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.action) params.set("action", query.action);
  if (query.entity) params.set("entity", query.entity);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);

  const search = params.toString();
  return authorizedFetch<AuditLogListResult>(
    `/audit-logs${search ? `?${search}` : ""}`,
  );
}

export function auditLogOverviewRequest() {
  return authorizedFetch<AuditLogOverview>("/audit-logs/overview");
}



// Staff management types
export type StaffEmployeeRole =
  | "NURSE"
  | "RECEPTIONIST"
  | "LAB"
  | "PHARMACIST"
  | "ACCOUNTANT";

export type StaffEmployeeStatus = "ACTIVE" | "PENDING" | "SUSPENDED";

export type StaffEmployee = {
  id: string;
  userId: string;
  firstName: string | null;
  lastName: string | null;
  fullName: string;
  email: string;
  gender: string | null;
  avatarUrl: string | null;
  status: string;
  role: string;
  designation: string;
  department: { id: string; name: string };
  attendanceCount: number;
  leaveCount: number;
};

export type StaffEmployeeBrief = {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: string;
  designation: string;
  department: { id: string; name: string };
};

export type StaffEmployeeQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  departmentId?: string;
  role?: string;
  status?: StaffEmployeeStatus;
  sortBy?: "name" | "role" | "department";
  sortOrder?: "asc" | "desc";
};

export type StaffEmployeeListResult = {
  items: StaffEmployee[];
  meta: PaginationMeta;
};

export type CreateStaffEmployeeInput = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  gender: "MALE" | "FEMALE" | "OTHER";
  role: StaffEmployeeRole;
  departmentId: string;
  designation: string;
};

export type UpdateStaffEmployeeInput = {
  email?: string;
  firstName?: string;
  lastName?: string;
  gender?: "MALE" | "FEMALE" | "OTHER";
  role?: StaffEmployeeRole;
  departmentId?: string;
  designation?: string;
  status?: StaffEmployeeStatus;
};

export type AttendanceStatus = "PRESENT" | "LATE" | "ABSENT" | "ON_LEAVE";

export type StaffAttendance = {
  id: string;
  employeeId: string;
  employee: StaffEmployeeBrief;
  date: string;
  clockIn: string;
  clockOut: string | null;
  status: AttendanceStatus;
  statusLabel: string;
};

export type StaffAttendanceQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  employeeId?: string;
  status?: AttendanceStatus;
  from?: string;
  to?: string;
};

export type StaffAttendanceListResult = {
  items: StaffAttendance[];
  meta: PaginationMeta;
};

export type StaffAttendanceSummary = {
  date: string;
  total: number;
  present: number;
  late: number;
  absent: number;
  onLeave: number;
  open: number;
};

export type CreateStaffAttendanceInput = {
  employeeId: string;
  date: string;
  clockIn: string;
  clockOut?: string;
  status?: AttendanceStatus;
};

export type UpdateStaffAttendanceInput = {
  date?: string;
  clockIn?: string;
  clockOut?: string;
  status?: AttendanceStatus;
};

export type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED";

export type StaffLeave = {
  id: string;
  employeeId: string;
  employee: StaffEmployeeBrief;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  statusLabel: string;
};

export type StaffLeaveQuery = {
  page?: number;
  pageSize?: number;
  search?: string;
  employeeId?: string;
  status?: LeaveStatus;
  from?: string;
  to?: string;
};

export type StaffLeaveListResult = {
  items: StaffLeave[];
  meta: PaginationMeta;
};

export type CreateStaffLeaveInput = {
  employeeId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status?: LeaveStatus;
};

export type UpdateStaffLeaveInput = {
  startDate?: string;
  endDate?: string;
  reason?: string;
  status?: LeaveStatus;
};

export type CreateMyLeaveInput = {
  startDate: string;
  endDate: string;
  reason: string;
};

export type StaffMeResult = {
  employee: StaffEmployee | null;
};

export function staffEmployeesRequest(query: StaffEmployeeQuery = {}) {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.departmentId) params.set("departmentId", query.departmentId);
  if (query.role) params.set("role", query.role);
  if (query.status) params.set("status", query.status);
  if (query.sortBy) params.set("sortBy", query.sortBy);
  if (query.sortOrder) params.set("sortOrder", query.sortOrder);
  const search = params.toString();
  return authorizedFetch<StaffEmployeeListResult>(
    `/staff/employees${search ? `?${search}` : ""}`,
  );
}

export function staffEmployeeRequest(id: string) {
  return authorizedFetch<StaffEmployee>(
    `/staff/employees/${encodeURIComponent(id)}`,
  );
}

export function createStaffEmployeeRequest(input: CreateStaffEmployeeInput) {
  return authorizedFetch<StaffEmployee>("/staff/employees", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateStaffEmployeeRequest(
  id: string,
  input: UpdateStaffEmployeeInput,
) {
  return authorizedFetch<StaffEmployee>(
    `/staff/employees/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function staffAttendanceRequest(query: StaffAttendanceQuery = {}) {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.employeeId) params.set("employeeId", query.employeeId);
  if (query.status) params.set("status", query.status);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  const search = params.toString();
  return authorizedFetch<StaffAttendanceListResult>(
    `/staff/attendance${search ? `?${search}` : ""}`,
  );
}

export function staffAttendanceSummaryRequest(date?: string) {
  const search = date ? `?date=${encodeURIComponent(date)}` : "";
  return authorizedFetch<StaffAttendanceSummary>(
    `/staff/attendance/summary${search}`,
  );
}

export function createStaffAttendanceRequest(
  input: CreateStaffAttendanceInput,
) {
  return authorizedFetch<StaffAttendance>("/staff/attendance", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateStaffAttendanceRequest(
  id: string,
  input: UpdateStaffAttendanceInput,
) {
  return authorizedFetch<StaffAttendance>(
    `/staff/attendance/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function staffLeavesRequest(query: StaffLeaveQuery = {}) {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.employeeId) params.set("employeeId", query.employeeId);
  if (query.status) params.set("status", query.status);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  const search = params.toString();
  return authorizedFetch<StaffLeaveListResult>(
    `/staff/leaves${search ? `?${search}` : ""}`,
  );
}

export function createStaffLeaveRequest(input: CreateStaffLeaveInput) {
  return authorizedFetch<StaffLeave>("/staff/leaves", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateStaffLeaveRequest(
  id: string,
  input: UpdateStaffLeaveInput,
) {
  return authorizedFetch<StaffLeave>(
    `/staff/leaves/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
  );
}

export function staffMeRequest() {
  return authorizedFetch<StaffMeResult>("/staff/me");
}

export function myAttendanceRequest(query: StaffAttendanceQuery = {}) {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  const search = params.toString();
  return authorizedFetch<StaffAttendanceListResult>(
    `/staff/me/attendance${search ? `?${search}` : ""}`,
  );
}

export function clockInRequest() {
  return authorizedFetch<StaffAttendance>("/staff/me/attendance/clock-in", {
    method: "POST",
  });
}

export function clockOutRequest() {
  return authorizedFetch<StaffAttendance>("/staff/me/attendance/clock-out", {
    method: "POST",
  });
}

export function myLeavesRequest() {
  return authorizedFetch<StaffLeaveListResult>("/staff/me/leaves?pageSize=50");
}

export function createMyLeaveRequest(input: CreateMyLeaveInput) {
  return authorizedFetch<StaffLeave>("/staff/me/leaves", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
