import 'dotenv/config';
import * as argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { seedStaffDemo } from './seed-staff';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const DEMO_PREFIX = 'demo-';
const DEMO_PASSWORD = '123456789';
const DEMO_ADMIN_EMAIL = 'demo.admin@medicore.test';

// Real-people portrait per account (randomuser.me), gender-matched and
// deterministic by index so reseeds keep the same faces.
function portraitUrl(gender: string, index: number) {
  const set = gender.trim().toLowerCase().startsWith('f') ? 'women' : 'men';
  const number = (index % 90) + 1;
  return `https://randomuser.me/api/portraits/${set}/${number}.jpg`;
}

const DEPARTMENTS = [
  {
    id: 'demo-dept-medicine',
    name: 'General Medicine',
    description:
      'Diagnosis, treatment and long-term care for adult medical conditions.',
    location: 'Level 2 · Medical Wing',
    phone: '+94 11 245 8102',
  },
  {
    id: 'demo-dept-cardiology',
    name: 'Cardiology',
    description:
      'Heart health, diagnostic testing and specialist cardiac follow-up.',
    location: 'Level 3 · Heart Centre',
    phone: '+94 11 245 8110',
  },
  {
    id: 'demo-dept-paediatrics',
    name: 'Paediatrics',
    description: 'Medical care for infants, children and adolescents under 16.',
    location: 'Level 1 · Children’s Wing',
    phone: '+94 11 245 8124',
  },
  {
    id: 'demo-dept-obgyn',
    name: 'Obstetrics & Gynaecology',
    description:
      'Pregnancy care, women’s health and specialist gynaecological services.',
    location: 'Level 4 · Women’s Centre',
    phone: '+94 11 245 8133',
  },
  {
    id: 'demo-dept-orthopaedics',
    name: 'Orthopaedics',
    description:
      'Bone, joint and musculoskeletal assessment, surgery and rehabilitation.',
    location: 'Level 2 · Surgical Wing',
    phone: '+94 11 245 8147',
  },
  {
    id: 'demo-dept-dermatology',
    name: 'Dermatology',
    description: 'Diagnosis and treatment of skin, hair and nail conditions.',
    location: 'Level 1 · Outpatient Clinic',
    phone: '+94 11 245 8155',
  },
];

const WARDS = [
  {
    id: 'demo-ward-3',
    name: 'Ward 3',
    type: 'GENERAL',
    floor: 'Level 3 · East Wing',
    description:
      'General medicine inpatient care with 24-hour nursing cover and daily consultant rounds.',
    dailyRate: 6500,
    beds: ['12A', '12B', '13A', '13B', '14A', '14B'],
  },
  {
    id: 'demo-ward-5',
    name: 'Ward 5',
    type: 'SURGICAL',
    floor: 'Level 5 · West Wing',
    description:
      'Post-operative recovery and surgical inpatient care with theatre liaison.',
    dailyRate: 8500,
    beds: ['08A', '08B', '09A', '09B', '10A'],
  },
  {
    id: 'demo-ward-icu',
    name: 'Intensive Care',
    type: 'ICU',
    floor: 'Level 2 · Critical Care',
    description:
      'High-dependency and critical care beds with continuous monitoring.',
    dailyRate: 24000,
    beds: ['01', '02', '03', '04'],
  },
  {
    id: 'demo-ward-2',
    name: 'Ward 2',
    type: 'MATERNITY',
    floor: 'Level 4 · Women’s Centre',
    description:
      'Antenatal, delivery and postnatal inpatient care for mothers and newborns.',
    dailyRate: 7500,
    beds: ['06A', '06B', '06C', '07A', '07B'],
  },
  {
    id: 'demo-ward-4',
    name: 'Ward 4',
    type: 'PAEDIATRIC',
    floor: 'Level 1 · Children’s Wing',
    description:
      'Inpatient care for infants, children and adolescents with parent accommodation.',
    dailyRate: 5500,
    beds: ['15A', '15B', '16A', '16B'],
  },
] as const;

const DOCTORS = [
  {
    key: 'anushka',
    email: 'anushka.perera@medicore.test',
    firstName: 'Anushka',
    lastName: 'Perera',
    gender: 'FEMALE',
    phone: '+94 77 230 4108',
    department: 'Cardiology',
    specialization: 'Consultant Cardiologist',
    licenseNumber: 'SLMC-DEMO-42871',
    consultationFee: 5000,
    room: 'Heart Centre · Room 3',
    bio: 'Consultant cardiologist focused on preventive cardiology, heart failure and post-operative cardiac rehabilitation.',
    clinicDays: [1, 2, 3, 4, 5],
    afternoonDays: [1, 3, 5],
  },
  {
    key: 'ruwan',
    email: 'ruwan.jayasinghe@medicore.test',
    firstName: 'Ruwan',
    lastName: 'Jayasinghe',
    gender: 'MALE',
    phone: '+94 71 445 2206',
    department: 'General Medicine',
    specialization: 'Consultant Physician',
    licenseNumber: 'SLMC-DEMO-38194',
    consultationFee: 3500,
    room: 'Medical Wing · Room 12',
    bio: 'Consultant physician with a special interest in diabetes, hypertension and complex internal medicine.',
    clinicDays: [1, 2, 3, 4, 5],
    afternoonDays: [2, 4],
  },
  {
    key: 'ishara',
    email: 'ishara.fernando@medicore.test',
    firstName: 'Ishara',
    lastName: 'Fernando',
    gender: 'FEMALE',
    phone: '+94 76 118 7042',
    department: 'Paediatrics',
    specialization: 'Consultant Paediatrician',
    licenseNumber: 'SLMC-DEMO-51263',
    consultationFee: 3000,
    room: 'Children’s Wing · Room 5',
    bio: 'Consultant paediatrician providing newborn, developmental and acute childhood care.',
    clinicDays: [1, 2, 3, 4, 5, 6],
    afternoonDays: [1, 3],
  },
  {
    key: 'malini',
    email: 'malini.wickramasinghe@medicore.test',
    firstName: 'Malini',
    lastName: 'Wickramasinghe',
    gender: 'FEMALE',
    phone: '+94 77 905 3319',
    department: 'Obstetrics & Gynaecology',
    specialization: 'Consultant Obstetrician',
    licenseNumber: 'SLMC-DEMO-34772',
    consultationFee: 4500,
    room: 'Women’s Centre · Room 8',
    bio: 'Consultant obstetrician and gynaecologist supporting antenatal, postnatal and reproductive health care.',
    clinicDays: [1, 2, 4, 5],
    afternoonDays: [1, 2, 4],
  },
  {
    key: 'dinesh',
    email: 'dinesh.ratnayake@medicore.test',
    firstName: 'Dinesh',
    lastName: 'Ratnayake',
    gender: 'MALE',
    phone: '+94 70 662 8814',
    department: 'Orthopaedics',
    specialization: 'Consultant Orthopaedic Surgeon',
    licenseNumber: 'SLMC-DEMO-46618',
    consultationFee: 5000,
    room: 'Surgical Wing · Room 2',
    bio: 'Consultant orthopaedic surgeon specialising in joint replacement, sports injuries and fracture care.',
    clinicDays: [1, 3, 4, 5],
    afternoonDays: [1, 3, 5],
  },
  {
    key: 'tharindu',
    email: 'tharindu.silva@medicore.test',
    firstName: 'Tharindu',
    lastName: 'Silva',
    gender: 'MALE',
    phone: '+94 71 703 2290',
    department: 'Dermatology',
    specialization: 'Consultant Dermatologist',
    licenseNumber: 'SLMC-DEMO-52901',
    consultationFee: 3500,
    room: 'Outpatient Clinic · Room 6',
    bio: 'Consultant dermatologist treating inflammatory skin disease, skin cancer screening and hair disorders.',
    clinicDays: [1, 2, 3, 4, 6],
    afternoonDays: [2, 4],
  },
];

const PATIENTS = [
  [
    'Nimal',
    'Perera',
    'Male',
    '1957-03-14',
    '+94 77 245 1180',
    '45/2, Temple Road, Nugegoda',
    0,
  ],
  [
    'Kavindi',
    'Fernando',
    'Female',
    '1992-07-21',
    '+94 71 882 4403',
    '18, Lake Drive, Colombo 05',
    0,
  ],
  [
    'Ruwan',
    'Jayasuriya',
    'Male',
    '1978-11-02',
    '+94 76 331 9027',
    '22A, Flower Road, Colombo 07',
    1,
  ],
  [
    'Dilani',
    'Wickramasinghe',
    'Female',
    '1985-01-19',
    '+94 77 410 2285',
    '7, Hospital Lane, Rajagiriya',
    2,
  ],
  [
    'Sanjeewa',
    'Bandara',
    'Male',
    '1963-09-08',
    '+94 70 552 7714',
    '88, Main Street, Battaramulla',
    2,
  ],
  [
    'Ayesha',
    'Silva',
    'Female',
    '1998-05-27',
    '+94 71 650 3391',
    '12, Park Avenue, Dehiwala',
    3,
  ],
  [
    'Mohamed',
    'Rizwan',
    'Male',
    '1980-12-11',
    '+94 77 902 6613',
    '31, Mosque Road, Wellawatte',
    4,
  ],
  [
    'Chamari',
    'Gunasekara',
    'Female',
    '1972-04-30',
    '+94 75 218 4408',
    '54, Garden Road, Kelaniya',
    5,
  ],
  [
    'Tharindu',
    'Mendis',
    'Male',
    '1995-08-16',
    '+94 76 774 1290',
    '9, Station Road, Moratuwa',
    6,
  ],
  [
    'Ishani',
    'Weerasinghe',
    'Female',
    '1989-02-03',
    '+94 71 335 8872',
    '26, Hill Street, Kandy',
    7,
  ],
  [
    'Arjun',
    'Selvarajah',
    'Male',
    '1969-06-25',
    '+94 77 118 5520',
    '14, Kovil Lane, Jaffna',
    8,
  ],
  [
    'Malani',
    'Rajapaksa',
    'Female',
    '1954-10-09',
    '+94 70 447 2219',
    '63, Circular Road, Galle',
    8,
  ],
  [
    'Kasun',
    'Abeywardena',
    'Male',
    '1991-03-07',
    '+94 76 508 3346',
    '2/5, Green Path, Colombo 07',
    9,
  ],
  [
    'Nadeesha',
    'Karunaratne',
    'Female',
    '1983-07-14',
    '+94 71 220 9945',
    '41, Railway Avenue, Homagama',
    10,
  ],
  [
    'Fathima',
    'Zahra',
    'Female',
    '2001-01-22',
    '+94 77 630 1187',
    '17, Church Street, Negombo',
    11,
  ],
  [
    'Priyantha',
    'Ekanayake',
    'Male',
    '1960-05-18',
    '+94 75 901 6634',
    '72, Temple Lane, Kurunegala',
    12,
  ],
  [
    'Sachini',
    'Alwis',
    'Female',
    '1996-09-29',
    '+94 76 244 7710',
    '8, Rose Garden, Nugegoda',
    13,
  ],
  [
    'Dinesh',
    'Kumarasinghe',
    'Male',
    '1975-12-04',
    '+94 71 778 2206',
    '33, Market Street, Panadura',
    14,
  ],
  [
    'Anjali',
    'de Silva',
    'Female',
    '1966-08-23',
    '+94 77 305 4491',
    '19, Sea View, Mount Lavinia',
    18,
  ],
  [
    'Lahiru',
    'Peiris',
    'Male',
    '2004-02-15',
    '+94 70 883 5572',
    '5, School Lane, Gampaha',
    22,
  ],
  [
    'Renuka',
    'Herath',
    'Female',
    '1979-06-06',
    '+94 76 419 8823',
    '27, River Road, Kalutara',
    26,
  ],
  [
    'Ashan',
    'Weerasooriya',
    'Male',
    '1987-10-31',
    '+94 71 562 9980',
    '11, Lake Road, Kotte',
    32,
  ],
  [
    'Shalini',
    'Mendis',
    'Female',
    '1993-04-17',
    '+94 77 811 2245',
    '64, Flower Garden, Battaramulla',
    40,
  ],
  [
    'Roshan',
    'de Alwis',
    'Male',
    '1951-11-26',
    '+94 75 336 7728',
    '3, Old Road, Nawala',
    55,
  ],
  [
    'Hiruni',
    'Jayawardena',
    'Female',
    '1990-07-08',
    '+94 76 990 4417',
    '38, New Lane, Maharagama',
    70,
  ],
  [
    'Vikum',
    'Seneviratne',
    'Male',
    '1982-03-12',
    '+94 71 204 6639',
    '16, Hill Avenue, Kandy',
    95,
  ],
  [
    'Nayana',
    'Dissanayake',
    'Female',
    '1974-09-01',
    '+94 77 450 9972',
    '52, Park Road, Colombo 08',
    130,
  ],
  [
    'Mahesh',
    'Cooray',
    'Male',
    '1999-05-20',
    '+94 70 117 8854',
    '21, Temple Street, Negombo',
    170,
  ],
] as const;

const MEDICINES = [
  {
    name: 'Paracetamol 500 mg',
    category: 'ANALGESIC',
    form: 'TABLET',
    strength: '500 mg',
    unit: 'tablet',
    batchNumber: 'PCM-24118',
    supplier: 'Ceylon Pharma Distributors',
    location: 'Shelf A1',
    description: 'First-line analgesic and antipyretic for mild to moderate pain.',
    stockQuantity: 8,
    price: 2.5,
    expiryInDays: 180,
  },
  {
    name: 'Amoxicillin 500 mg',
    category: 'ANTIBIOTIC',
    form: 'CAPSULE',
    strength: '500 mg',
    unit: 'capsule',
    batchNumber: 'AMX-24092',
    supplier: 'State Pharmaceuticals Corporation',
    location: 'Shelf B2',
    description: 'Broad-spectrum penicillin for respiratory and soft-tissue infections.',
    stockQuantity: 4,
    price: 12,
    expiryInDays: 60,
  },
  {
    name: 'Metformin 500 mg',
    category: 'ANTIDIABETIC',
    form: 'TABLET',
    strength: '500 mg',
    unit: 'tablet',
    batchNumber: 'MET-24110',
    supplier: 'Hemas Pharmaceuticals',
    location: 'Shelf C1',
    description: 'First-line oral therapy for type 2 diabetes mellitus.',
    stockQuantity: 120,
    price: 4.5,
    expiryInDays: 300,
  },
  {
    name: 'Amlodipine 5 mg',
    category: 'CARDIOVASCULAR',
    form: 'TABLET',
    strength: '5 mg',
    unit: 'tablet',
    batchNumber: 'AML-24121',
    supplier: 'Ceylon Pharma Distributors',
    location: 'Shelf C2',
    description: 'Long-acting calcium channel blocker for hypertension.',
    stockQuantity: 75,
    price: 6,
    expiryInDays: 240,
  },
  {
    name: 'Atorvastatin 10 mg',
    category: 'CARDIOVASCULAR',
    form: 'TABLET',
    strength: '10 mg',
    unit: 'tablet',
    batchNumber: 'ATV-24077',
    supplier: 'Hemas Pharmaceuticals',
    location: 'Shelf C3',
    description: 'Statin therapy for dyslipidaemia and cardiovascular risk.',
    stockQuantity: 0,
    price: 9.5,
    expiryInDays: 150,
  },
  {
    name: 'Salbutamol Inhaler',
    category: 'RESPIRATORY',
    form: 'INHALER',
    strength: '100 mcg/dose',
    unit: 'inhaler',
    batchNumber: 'SLB-24065',
    supplier: 'GlaxoSmithKline Lanka',
    location: 'Shelf D1',
    description: 'Reliever inhaler for asthma and reversible airway obstruction.',
    stockQuantity: 18,
    price: 680,
    expiryInDays: 40,
  },
  {
    name: 'Omeprazole 20 mg',
    category: 'GASTROINTESTINAL',
    form: 'CAPSULE',
    strength: '20 mg',
    unit: 'capsule',
    batchNumber: 'OMP-24102',
    supplier: 'State Pharmaceuticals Corporation',
    location: 'Shelf B1',
    description: 'Proton pump inhibitor for reflux and peptic ulcer disease.',
    stockQuantity: 65,
    price: 7.25,
    expiryInDays: 220,
  },
  {
    name: 'Cetirizine 10 mg',
    category: 'ANTIHISTAMINE',
    form: 'TABLET',
    strength: '10 mg',
    unit: 'tablet',
    batchNumber: 'CTZ-24088',
    supplier: 'Ceylon Pharma Distributors',
    location: 'Shelf A2',
    description: 'Second-generation antihistamine for allergic rhinitis and urticaria.',
    stockQuantity: 14,
    price: 3,
    expiryInDays: 85,
  },
  {
    name: 'Insulin Glargine 100 IU/mL',
    category: 'HORMONE',
    form: 'INJECTION',
    strength: '100 IU/mL',
    unit: 'vial',
    batchNumber: 'INS-24051',
    supplier: 'Novo Nordisk Lanka',
    location: 'Cold room 1',
    description: 'Long-acting basal insulin for type 1 and type 2 diabetes.',
    stockQuantity: 9,
    price: 2450,
    expiryInDays: 120,
  },
  {
    name: 'Furosemide 40 mg',
    category: 'DIURETIC',
    form: 'TABLET',
    strength: '40 mg',
    unit: 'tablet',
    batchNumber: 'FRS-23112',
    supplier: 'Hemas Pharmaceuticals',
    location: 'Shelf C4',
    description: 'Loop diuretic for fluid overload and heart failure.',
    stockQuantity: 42,
    price: 5.5,
    expiryInDays: -10,
  },
  {
    name: 'Ibuprofen 400 mg',
    category: 'NSAID',
    form: 'TABLET',
    strength: '400 mg',
    unit: 'tablet',
    batchNumber: 'IBU-24119',
    supplier: 'Ceylon Pharma Distributors',
    location: 'Shelf A3',
    description: 'Non-steroidal anti-inflammatory for pain and inflammation.',
    stockQuantity: 95,
    price: 4,
    expiryInDays: 400,
  },
  {
    name: 'Azithromycin 250 mg',
    category: 'ANTIBIOTIC',
    form: 'TABLET',
    strength: '250 mg',
    unit: 'tablet',
    batchNumber: 'AZT-24104',
    supplier: 'State Pharmaceuticals Corporation',
    location: 'Shelf B3',
    description: 'Macrolide antibiotic for respiratory and skin infections.',
    stockQuantity: 20,
    price: 28,
    expiryInDays: 110,
  },
] as const;

const APPOINTMENT_REASONS = [
  'Chest pain follow-up',
  'Routine antenatal check',
  'Fever and cough',
  'Post-operative review',
  'Annual wellness visit',
  'Diabetes review',
  'Childhood immunisation',
  'Skin rash assessment',
  'Lower back pain',
  'Blood pressure review',
];

const LAB_CATALOG = [
  {
    key: 'fbc',
    name: 'Full Blood Count',
    category: 'HAEMATOLOGY',
    sampleType: 'BLOOD',
    price: 1800,
    turnaroundHours: 6,
    referenceRange: 'Hb 13.0–17.0 g/dL · WBC 4.0–11.0 ×10⁹/L · Platelets 150–450 ×10⁹/L',
    description:
      'Complete blood picture for anaemia, infection and platelet disorders.',
  },
  {
    key: 'lipid',
    name: 'Lipid Profile',
    category: 'BIOCHEMISTRY',
    sampleType: 'SERUM',
    price: 2400,
    turnaroundHours: 24,
    referenceRange: 'Total cholesterol < 5.2 mmol/L · LDL < 3.4 mmol/L',
    description: 'Fasting cholesterol and triglyceride assessment.',
  },
  {
    key: 'hba1c',
    name: 'HbA1c',
    category: 'BIOCHEMISTRY',
    sampleType: 'BLOOD',
    price: 2200,
    turnaroundHours: 24,
    referenceRange: '4.0–5.6% (non-diabetic range)',
    description: 'Three-month average glycaemic control for diabetes care.',
  },
  {
    key: 'thyroid',
    name: 'Thyroid Function',
    category: 'BIOCHEMISTRY',
    sampleType: 'SERUM',
    price: 3200,
    turnaroundHours: 48,
    referenceRange: 'TSH 0.4–4.0 mIU/L · Free T4 9–19 pmol/L',
    description: 'TSH and free thyroxine for thyroid dysfunction.',
  },
  {
    key: 'urinalysis',
    name: 'Urinalysis',
    category: 'URINALYSIS',
    sampleType: 'URINE',
    price: 1200,
    turnaroundHours: 4,
    referenceRange: 'Clear · pH 5.0–8.0 · No blood, protein or nitrites',
    description: 'Dipstick and microscopy screen for urinary tract pathology.',
  },
  {
    key: 'liver',
    name: 'Liver Function',
    category: 'BIOCHEMISTRY',
    sampleType: 'SERUM',
    price: 2800,
    turnaroundHours: 24,
    referenceRange: 'ALT 7–56 U/L · AST 10–40 U/L · Bilirubin < 21 µmol/L',
    description: 'Liver enzymes, bilirubin and synthetic function.',
  },
  {
    key: 'renal',
    name: 'Renal Profile',
    category: 'BIOCHEMISTRY',
    sampleType: 'SERUM',
    price: 2600,
    turnaroundHours: 24,
    referenceRange: 'Creatinine 60–110 µmol/L · eGFR > 90 mL/min',
    description: 'Urea, creatinine and electrolytes for kidney function.',
  },
  {
    key: 'dengue',
    name: 'Dengue NS1 Antigen',
    category: 'SEROLOGY',
    sampleType: 'SERUM',
    price: 3500,
    turnaroundHours: 6,
    referenceRange: 'Negative',
    description: 'Early dengue infection marker for febrile illness.',
  },
  {
    key: 'chest-xray',
    name: 'Chest X-ray',
    category: 'IMAGING',
    sampleType: 'IMAGING',
    price: 4500,
    turnaroundHours: 12,
    referenceRange: 'No active cardiopulmonary abnormality',
    description: 'PA chest radiograph for respiratory and cardiac assessment.',
  },
  {
    key: 'ecg',
    name: 'ECG',
    category: 'CARDIOLOGY',
    sampleType: 'IMAGING',
    price: 3000,
    turnaroundHours: 2,
    referenceRange: 'Sinus rhythm · Normal axis and intervals',
    description: 'Twelve-lead electrocardiogram for cardiac rhythm assessment.',
  },
] as const;

const DIAGNOSES = [
  [
    'Essential hypertension',
    'Continue amlodipine 5 mg daily. Salt restriction and home BP diary advised.',
  ],
  [
    'Type 2 diabetes mellitus',
    'Metformin 500 mg twice daily with meals. HbA1c review in three months.',
  ],
  [
    'Acute viral pharyngitis',
    'Symptomatic care with paracetamol and fluids. Return if fever persists beyond three days.',
  ],
  [
    'Bronchial asthma',
    'Salbutamol inhaler as required. Reviewed inhaler technique and peak flow diary.',
  ],
  [
    'Antenatal care',
    'Routine antenatal assessment. Iron and folic acid supplementation continued.',
  ],
  [
    'Osteoarthritis of knee',
    'Physiotherapy referral and short course of ibuprofen. Weight management discussed.',
  ],
  [
    'Migraine without aura',
    'Trigger diary advised. Paracetamol for acute episodes.',
  ],
  [
    'Iron deficiency anaemia',
    'Oral iron commenced. Repeat full blood count in six weeks.',
  ],
  [
    'Acute gastroenteritis',
    'Oral rehydration therapy. Advised to return if unable to tolerate fluids.',
  ],
  [
    'Allergic rhinitis',
    'Cetirizine 10 mg at night and allergen avoidance advice.',
  ],
  [
    'Urinary tract infection',
    'Short course of antibiotics. Urine culture sent.',
  ],
  [
    'Dyslipidaemia',
    'Atorvastatin commenced. Diet and exercise plan discussed.',
  ],
];

const RECORD_SYMPTOMS = [
  'Headache and intermittent dizziness for two weeks',
  'Increased thirst and fatigue over the past month',
  'Sore throat and low-grade fever for three days',
  'Wheeze and shortness of breath on exertion',
  'Routine antenatal review, no acute complaints',
  'Knee pain aggravated by walking and stairs',
  'Recurrent throbbing headaches with light sensitivity',
  'Tiredness and breathlessness on mild activity',
  'Loose stools and reduced appetite',
  'Sneezing and nasal congestion in the mornings',
  'Burning discomfort passing urine',
  'No symptoms, routine lipid review',
];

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

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function utcDateOnly(date: Date) {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

function escapePdfText(value: string) {
  return value.replace(/[\\()]/g, (character) => `\\${character}`);
}

function buildDemoPdf(title: string, lines: string[]) {
  const content = [
    'BT',
    '/F1 20 Tf',
    '72 780 Td',
    `(${escapePdfText('MediCore Hospital')}) Tj`,
    '/F1 14 Tf',
    '0 -30 Td',
    `(${escapePdfText(title)}) Tj`,
    '/F1 11 Tf',
    '0 -28 Td',
    ...lines.flatMap((line) => [`(${escapePdfText(line)}) Tj`, '0 -18 Td']),
    'ET',
  ].join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];

  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;

  for (const offset of offsets) {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  }

  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'latin1');
}

function atLocalTime(date: Date, hour: number, minute = 0) {
  const value = new Date(date);
  value.setHours(hour, minute, 0, 0);
  return value;
}

function clampToNow(value: Date, now: Date) {
  return value.getTime() > now.getTime()
    ? new Date(now.getTime() - 5 * 60 * 1000)
    : value;
}

async function main() {
  const [doctorRole, adminRole, patientCountBefore] = await Promise.all([
    prisma.role.findUnique({ where: { name: 'DOCTOR' } }),
    prisma.role.findUnique({ where: { name: 'ADMIN' } }),
    prisma.patient.count(),
  ]);

  if (!doctorRole || !adminRole) {
    throw new Error(
      'The DOCTOR or ADMIN role is missing. Run `npm run seed` first.',
    );
  }

  const now = new Date();
  const today = startOfDay(now);
  const passwordHash = await argon2.hash(DEMO_PASSWORD, {
    type: argon2.argon2id,
  });

  const adminUser = await prisma.user.upsert({
    where: { email: DEMO_ADMIN_EMAIL },
    update: {
      passwordHash,
      status: 'ACTIVE',
      roleId: adminRole.id,
      firstName: 'Nadeesha',
      lastName: 'Bandara',
      gender: 'FEMALE',
    },
    create: {
      email: DEMO_ADMIN_EMAIL,
      passwordHash,
      status: 'ACTIVE',
      roleId: adminRole.id,
      firstName: 'Nadeesha',
      lastName: 'Bandara',
      gender: 'FEMALE',
      avatarUrl: portraitUrl('FEMALE', 0),
    },
  });

  // Accounts created while testing earlier checkpoints have no name or gender.
  // Fill only the empty fields so the greeting shows a real title, and never
  // overwrite a name the person has since set on their profile.
  const TEST_PROFILES = {
    'admin@hms.test': {
      firstName: 'Sanjeewa',
      lastName: 'Gunawardena',
      gender: 'MALE',
    },
    'doctor.ui@hms.test': {
      firstName: 'Sanura',
      lastName: 'Wijesinghe',
      gender: 'MALE',
    },
    'nurse.test@hms.test': {
      firstName: 'Amaya',
      lastName: 'Perera',
      gender: 'FEMALE',
    },
  } as const;

  for (const [email, profile] of Object.entries(TEST_PROFILES)) {
    await prisma.user.updateMany({
      where: { email, firstName: null },
      data: profile,
    });
  }

  const departmentIds = new Map<string, string>();
  for (const department of DEPARTMENTS) {
    const record = await prisma.department.upsert({
      where: { name: department.name },
      update: {
        description: department.description,
        location: department.location,
        phone: department.phone,
      },
      create: {
        id: department.id,
        name: department.name,
        description: department.description,
        location: department.location,
        phone: department.phone,
      },
    });
    departmentIds.set(department.name, record.id);
  }

  const doctorIds = new Map<string, string>();
  for (const [doctorIndex, doctor] of DOCTORS.entries()) {
    const user = await prisma.user.upsert({
      where: { email: doctor.email },
      update: {
        passwordHash,
        status: 'ACTIVE',
        roleId: doctorRole.id,
        firstName: doctor.firstName,
        lastName: doctor.lastName,
        gender: doctor.gender,
      },
      create: {
        email: doctor.email,
        passwordHash,
        status: 'ACTIVE',
        roleId: doctorRole.id,
        firstName: doctor.firstName,
        lastName: doctor.lastName,
        gender: doctor.gender,
        avatarUrl: portraitUrl(doctor.gender, doctorIndex + 1),
      },
    });

    const profile = await prisma.doctor.upsert({
      where: { userId: user.id },
      update: {
        departmentId: departmentIds.get(doctor.department)!,
        firstName: doctor.firstName,
        lastName: doctor.lastName,
        phone: doctor.phone,
        specialization: doctor.specialization,
        licenseNumber: doctor.licenseNumber,
        consultationFee: doctor.consultationFee,
        bio: doctor.bio,
      },
      create: {
        userId: user.id,
        departmentId: departmentIds.get(doctor.department)!,
        firstName: doctor.firstName,
        lastName: doctor.lastName,
        phone: doctor.phone,
        specialization: doctor.specialization,
        licenseNumber: doctor.licenseNumber,
        consultationFee: doctor.consultationFee,
        bio: doctor.bio,
      },
    });

    doctorIds.set(doctor.key, profile.id);
  }

  await prisma.doctorSchedule.deleteMany({
    where: { id: { startsWith: `${DEMO_PREFIX}schedule-` } },
  });

  const schedules = DOCTORS.flatMap((doctor) => {
    const doctorId = doctorIds.get(doctor.key)!;

    return [
      ...doctor.clinicDays.map((dayOfWeek) => ({
        id: `${DEMO_PREFIX}schedule-${doctor.key}-${dayOfWeek}-morning`,
        doctorId,
        dayOfWeek,
        startTime: '09:00',
        endTime: '12:30',
        slotMinutes: 15,
        room: doctor.room,
        isActive: true,
      })),
      ...doctor.afternoonDays.map((dayOfWeek) => ({
        id: `${DEMO_PREFIX}schedule-${doctor.key}-${dayOfWeek}-afternoon`,
        doctorId,
        dayOfWeek,
        startTime: '14:00',
        endTime: '16:30',
        slotMinutes: 20,
        room: doctor.room,
        isActive: true,
      })),
    ];
  });

  await prisma.doctorSchedule.createMany({ data: schedules });

  const medicineIds = new Map<string, string>();
  const medicinePrices = new Map<string, number>();

  for (const medicine of MEDICINES) {
    const record = await prisma.medicine.upsert({
      where: { name: medicine.name },
      update: {
        category: medicine.category,
        form: medicine.form,
        strength: medicine.strength,
        unit: medicine.unit,
        batchNumber: medicine.batchNumber,
        supplier: medicine.supplier,
        location: medicine.location,
        description: medicine.description,
        stockQuantity: medicine.stockQuantity,
        price: medicine.price,
        expiryDate: addDays(now, medicine.expiryInDays),
        isActive: true,
      },
      create: {
        id: `demo-med-${medicine.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: medicine.name,
        category: medicine.category,
        form: medicine.form,
        strength: medicine.strength,
        unit: medicine.unit,
        batchNumber: medicine.batchNumber,
        supplier: medicine.supplier,
        location: medicine.location,
        description: medicine.description,
        stockQuantity: medicine.stockQuantity,
        price: medicine.price,
        expiryDate: addDays(now, medicine.expiryInDays),
        isActive: true,
      },
    });

    medicineIds.set(medicine.name, record.id);
    medicinePrices.set(medicine.name, medicine.price);
  }

  // Remove only demo operational data; demo staff and inventory are upserted.
  await prisma.stockMovement.deleteMany({
    where: { id: { startsWith: `${DEMO_PREFIX}stock-` } },
  });
  await prisma.prescriptionItem.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });
  await prisma.prescription.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });
  await prisma.medicalRecord.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });
  await prisma.payment.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });
  await prisma.invoiceItem.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });
  await prisma.invoice.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });
  await prisma.appointment.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });
  await prisma.labTest.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });
  await prisma.labTestCatalog.deleteMany({
    where: { id: { startsWith: `${DEMO_PREFIX}lab-catalog-` } },
  });
  await prisma.admission.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });

  // Wards and beds are reference data for the occupancy board. Upsert them so
  // repeated demo seeds keep the same layout and never duplicate beds.
  const wardIds = new Map<string, string>();
  const bedIds = new Map<string, string>();

  for (const ward of WARDS) {
    const record = await prisma.ward.upsert({
      where: { name: ward.name },
      update: {
        type: ward.type,
        floor: ward.floor,
        description: ward.description,
        dailyRate: ward.dailyRate,
        isActive: true,
      },
      create: {
        id: ward.id,
        name: ward.name,
        type: ward.type,
        floor: ward.floor,
        description: ward.description,
        dailyRate: ward.dailyRate,
      },
    });

    wardIds.set(ward.id, record.id);

    for (const label of ward.beds) {
      const bed = await prisma.bed.upsert({
        where: { wardId_label: { wardId: record.id, label } },
        update: { isActive: true },
        create: {
          id: `${ward.id}-bed-${label.toLowerCase()}`,
          wardId: record.id,
          label,
        },
      });

      bedIds.set(`${ward.id}:${label}`, bed.id);
    }
  }
  await prisma.patientDocument.deleteMany({
    where: {
      OR: [
        { id: { startsWith: DEMO_PREFIX } },
        { patientId: { startsWith: DEMO_PREFIX } },
      ],
    },
  });
  await prisma.patient.deleteMany({
    where: { id: { startsWith: DEMO_PREFIX } },
  });

  const patients = PATIENTS.map((patient, index) => {
    const [firstName, lastName, gender, dateOfBirth, phone, address, daysAgo] =
      patient;
    return {
      id: `${DEMO_PREFIX}patient-${String(index + 1).padStart(3, '0')}`,
      firstName,
      lastName,
      gender,
      dateOfBirth: new Date(`${dateOfBirth}T00:00:00.000Z`),
      phone,
      address,
      photoUrl: portraitUrl(gender, index + 10),
      createdAt: clampToNow(
        atLocalTime(
          addDays(today, -daysAgo),
          9 + (index % 8),
          (index * 7) % 60,
        ),
        now,
      ),
    };
  });

  await prisma.patient.createMany({ data: patients });

  await prisma.patientDocument.createMany({
    data: [
      {
        id: `${DEMO_PREFIX}document-001`,
        patientId: `${DEMO_PREFIX}patient-001`,
        fileName: 'Cardiology referral.pdf',
        fileType: 'application/pdf',
        fileData: new Uint8Array(
          buildDemoPdf('Cardiology referral', [
            'Patient: Nimal Perera',
            'Date of birth: 14 March 1957',
            'Referred by: Dr Anushka Perera, Cardiology',
            'Reason: Assessment of exertional chest discomfort and blood pressure control.',
            'Please review the attached ECG and arrange a follow-up in four weeks.',
          ]),
        ),
        uploadedAt: addDays(now, -12),
      },
      {
        id: `${DEMO_PREFIX}document-002`,
        patientId: `${DEMO_PREFIX}patient-002`,
        fileName: 'Annual health report.pdf',
        fileType: 'application/pdf',
        fileData: new Uint8Array(
          buildDemoPdf('Annual health report', [
            'Patient: Kavindi Fernando',
            'Date of birth: 21 July 1992',
            'Summary: Routine annual review completed.',
            'Blood pressure, BMI and lipid profile are within target range.',
            'Advised to continue current activity and repeat screening in twelve months.',
          ]),
        ),
        uploadedAt: addDays(now, -6),
      },
    ],
  });

  const patientIds = patients.map((patient) => patient.id);
  const doctorList = DOCTORS.map((doctor) => ({
    id: doctorIds.get(doctor.key)!,
    key: doctor.key,
  }));

  const appointments: {
    id: string;
    patientId: string;
    doctorId: string;
    dateTime: Date;
    durationMinutes: number;
    status: string;
    reason: string;
    room: string | null;
    cancellationReason: string | null;
    cancelledAt: Date | null;
    completedAt: Date | null;
    createdAt: Date;
    updatedAt?: Date;
  }[] = [];

  function appointmentExtras(
    doctorId: string,
    dateTime: Date,
    status: string,
  ) {
    const doctor = DOCTORS[doctorList.findIndex((entry) => entry.id === doctorId)];
    let durationMinutes = 15;
    let room: string | null = null;

    if (doctor) {
      const day = dateTime.getDay() === 0 ? 7 : dateTime.getDay();
      const minutes = dateTime.getHours() * 60 + dateTime.getMinutes();

      if (doctor.clinicDays.includes(day)) {
        const start = 9 * 60;
        if (minutes >= start && minutes + durationMinutes <= 12 * 60 + 30) {
          room = doctor.room;
        }
      }

      if (doctor.afternoonDays.includes(day)) {
        const start = 14 * 60;
        if (minutes >= start && minutes + durationMinutes <= 16 * 60 + 30) {
          room = doctor.room;
        }
      }
    }

    return {
      durationMinutes,
      room,
      cancellationReason:
        status === 'CANCELLED'
          ? APPOINTMENT_REASONS[(dateTime.getDate() + dateTime.getHours()) % APPOINTMENT_REASONS.length]
          : null,
      cancelledAt: status === 'CANCELLED' ? dateTime : null,
      completedAt: status === 'COMPLETED' ? addMinutes(dateTime, durationMinutes) : null,
    };
  }

  for (let daysAgo = 29; daysAgo >= 1; daysAgo -= 1) {
    const count = 1 + ((daysAgo * 7) % 3);
    for (let position = 0; position < count; position += 1) {
      const dateTime = atLocalTime(
        addDays(today, -daysAgo),
        8 + ((position * 3 + daysAgo) % 9),
        position % 2 === 0 ? 0 : 30,
      );
      const status =
        (daysAgo + position) % 11 === 0
          ? 'CANCELLED'
          : (daysAgo + position) % 13 === 0
            ? 'NO_SHOW'
            : 'COMPLETED';

      appointments.push({
        id: `${DEMO_PREFIX}appt-past-${daysAgo}-${position + 1}`,
        patientId: patientIds[(daysAgo * 3 + position) % patientIds.length],
        doctorId: doctorList[(daysAgo + position) % doctorList.length].id,
        dateTime,
        status,
        reason:
          APPOINTMENT_REASONS[
            (daysAgo + position) % APPOINTMENT_REASONS.length
          ],
        createdAt: addDays(dateTime, -((daysAgo % 4) + 1)),
        ...appointmentExtras(
          doctorList[(daysAgo + position) % doctorList.length].id,
          dateTime,
          status,
        ),
      });
    }
  }

  const todayTimes = [
    [8, 30],
    [9, 0],
    [9, 30],
    [10, 15],
    [11, 30],
    [13, 30],
    [15, 0],
    [16, 30],
    [17, 15],
  ] as const;

  todayTimes.forEach(([hour, minute], index) => {
    const dateTime = atLocalTime(today, hour, minute);
    const status =
      index === 4
        ? 'CANCELLED'
        : dateTime.getTime() <= now.getTime()
          ? 'COMPLETED'
          : 'SCHEDULED';
    appointments.push({
      id: `${DEMO_PREFIX}appt-today-${index + 1}`,
      patientId: patientIds[index % patientIds.length],
      doctorId: doctorList[index % doctorList.length].id,
      dateTime,
      status,
      reason: APPOINTMENT_REASONS[index % APPOINTMENT_REASONS.length],
      createdAt: addDays(today, -((index % 5) + 1)),
      ...appointmentExtras(
        doctorList[index % doctorList.length].id,
        dateTime,
        status,
      ),
    });
  });

  for (let daysAhead = 1; daysAhead <= 7; daysAhead += 1) {
    const count = 2 + (daysAhead % 3);
    for (let position = 0; position < count; position += 1) {
      appointments.push({
        id: `${DEMO_PREFIX}appt-future-${daysAhead}-${position + 1}`,
        patientId: patientIds[(daysAhead * 4 + position) % patientIds.length],
        doctorId: doctorList[(daysAhead + position) % doctorList.length].id,
        dateTime: atLocalTime(
          addDays(today, daysAhead),
          9 + ((position * 2 + daysAhead) % 8),
          position % 2 === 0 ? 0 : 30,
        ),
        status: 'SCHEDULED',
        reason:
          APPOINTMENT_REASONS[
            (daysAhead + position) % APPOINTMENT_REASONS.length
          ],
        createdAt: addDays(today, -((position % 3) + 1)),
        ...appointmentExtras(
          doctorList[(daysAhead + position) % doctorList.length].id,
          atLocalTime(
            addDays(today, daysAhead),
            9 + ((position * 2 + daysAhead) % 8),
            position % 2 === 0 ? 0 : 30,
          ),
          'SCHEDULED',
        ),
      });
    }
  }

  await prisma.appointment.createMany({ data: appointments });

  const completedAppointments = appointments
    .filter((appointment) => appointment.status === 'COMPLETED')
    .slice(0, 12);

  const medicalRecords = completedAppointments.map((appointment, index) => ({
    id: `${DEMO_PREFIX}record-${String(index + 1).padStart(2, '0')}`,
    patientId: appointment.patientId,
    doctorId: appointment.doctorId,
    appointmentId: appointment.id,
    diagnosis: DIAGNOSES[index % DIAGNOSES.length][0],
    symptoms: RECORD_SYMPTOMS[index % RECORD_SYMPTOMS.length],
    treatment: DIAGNOSES[index % DIAGNOSES.length][1],
    notes:
      index % 4 === 0
        ? 'Counselled on lifestyle measures. Red-flag symptoms explained.'
        : null,
    followUpDate:
      index % 3 === 0 ? utcDateOnly(addDays(appointment.dateTime, 14)) : null,
    status: index === 1 ? 'DRAFT' : 'FINAL',
    createdAt: addDays(appointment.dateTime, 0),
  }));

  await prisma.medicalRecord.createMany({ data: medicalRecords });

  const prescriptionPlans = [
    [0, 'Paracetamol 500 mg', 'Azithromycin 250 mg'],
    [1, 'Metformin 500 mg', 'Amlodipine 5 mg'],
    [2, 'Salbutamol Inhaler', 'Cetirizine 10 mg'],
    [3, 'Cetirizine 10 mg', 'Omeprazole 20 mg'],
    [4, 'Furosemide 40 mg', 'Amlodipine 5 mg'],
    [5, 'Ibuprofen 400 mg', 'Paracetamol 500 mg'],
    [6, 'Insulin Glargine 100 IU/mL', 'Metformin 500 mg'],
    [7, 'Amoxicillin 500 mg', 'Paracetamol 500 mg'],
    [8, 'Omeprazole 20 mg', 'Cetirizine 10 mg'],
  ] as const;

  const dispensedPrescriptions = new Map<
    string,
    { prescriptionIndex: number; quantity: number }[]
  >();

  for (let index = 0; index < prescriptionPlans.length; index += 1) {
    const [recordIndex, firstMedicine, secondMedicine] =
      prescriptionPlans[index];
    const prescriptionId = `${DEMO_PREFIX}rx-${String(index + 1).padStart(2, '0')}`;
    const status = index < 5 ? 'DISPENSED' : index === 8 ? 'CANCELLED' : 'PENDING';
    const dispensedAt =
      status === 'DISPENSED'
        ? clampToNow(addDays(medicalRecords[recordIndex].createdAt, 1), now)
        : null;
    const items = [
      {
        id: `${DEMO_PREFIX}rxitem-${index + 1}-1`,
        medicineName: firstMedicine,
        quantity: 10 + index,
      },
      {
        id: `${DEMO_PREFIX}rxitem-${index + 1}-2`,
        medicineName: secondMedicine,
        quantity: 5 + index,
      },
    ];

    if (status === 'DISPENSED') {
      for (const item of items) {
        const lines = dispensedPrescriptions.get(item.medicineName) ?? [];
        lines.push({ prescriptionIndex: index, quantity: item.quantity });
        dispensedPrescriptions.set(item.medicineName, lines);
      }
    }

    await prisma.prescription.create({
      data: {
        id: prescriptionId,
        medicalRecordId: medicalRecords[recordIndex].id,
        status,
        notes:
          index % 3 === 0
            ? 'Take medicines after food and complete the full course.'
            : null,
        dispensedAt,
        dispensedById: status === 'DISPENSED' ? adminUser.id : null,
        dispenseNotes:
          status === 'DISPENSED'
            ? 'Dispensed with written dosing instructions and counselling.'
            : null,
        cancelledAt: status === 'CANCELLED' ? addDays(now, -2) : null,
        cancelReason:
          status === 'CANCELLED'
            ? 'Prescriber withdrew the prescription after review.'
            : null,
        items: {
          create: items.map((item) => ({
            id: item.id,
            medicineId: medicineIds.get(item.medicineName)!,
            quantity: item.quantity,
            dosage: 'As directed by the prescriber',
            unitPrice: medicinePrices.get(item.medicineName) ?? 0,
          })),
        },
      },
    });
  }

  const stockMovements: {
    id: string;
    medicineId: string;
    type: string;
    quantity: number;
    balanceAfter: number;
    reason: string;
    reference: string | null;
    createdById: string | null;
    createdAt: Date;
  }[] = [];

  for (const medicine of MEDICINES) {
    const medicineId = medicineIds.get(medicine.name)!;
    const slug = medicine.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const dispensedLines = (dispensedPrescriptions.get(medicine.name) ?? []).sort(
      (a, b) => a.prescriptionIndex - b.prescriptionIndex,
    );
    const totalDispensed = dispensedLines.reduce(
      (total, line) => total + line.quantity,
      0,
    );
    let balance = medicine.stockQuantity + totalDispensed;

    if (balance > 0) {
      stockMovements.push({
        id: `${DEMO_PREFIX}stock-receive-${slug}`,
        medicineId,
        type: 'RECEIVED',
        quantity: balance,
        balanceAfter: balance,
        reason: 'Opening stock received',
        reference: medicine.batchNumber,
        createdById: adminUser.id,
        createdAt: addDays(now, -90),
      });
    }

    for (const line of dispensedLines) {
      balance -= line.quantity;
      stockMovements.push({
        id: `${DEMO_PREFIX}stock-dispense-${line.prescriptionIndex + 1}-${slug}`,
        medicineId,
        type: 'DISPENSED',
        quantity: -line.quantity,
        balanceAfter: balance,
        reason: 'Prescription dispensed',
        reference: `${DEMO_PREFIX}rx-${String(line.prescriptionIndex + 1).padStart(2, '0')}`,
        createdById: adminUser.id,
        createdAt: clampToNow(
          addDays(medicalRecords[line.prescriptionIndex].createdAt, 1),
          now,
        ),
      });
    }
  }

  await prisma.stockMovement.createMany({ data: stockMovements });

  await prisma.labTestCatalog.createMany({
    data: LAB_CATALOG.map((entry) => ({
      id: `${DEMO_PREFIX}lab-catalog-${entry.key}`,
      name: entry.name,
      category: entry.category,
      sampleType: entry.sampleType,
      price: entry.price,
      turnaroundHours: entry.turnaroundHours,
      referenceRange: entry.referenceRange,
      description: entry.description,
    })),
  });

  const labStatuses = [
    ...Array.from({ length: 4 }, () => 'REQUESTED'),
    ...Array.from({ length: 3 }, () => 'COLLECTED'),
    ...Array.from({ length: 3 }, () => 'IN_PROGRESS'),
    ...Array.from({ length: 3 }, () => 'COMPLETED'),
    ...Array.from({ length: 5 }, () => 'VERIFIED'),
    'CANCELLED',
  ];

  const labResults: Record<
    string,
    { summary: string; data: string }
  > = {
    fbc: {
      summary: 'Mild normocytic anaemia',
      data: 'Haemoglobin: 11.4 g/dL\nWhite cell count: 6.8 ×10⁹/L\nPlatelets: 248 ×10⁹/L',
    },
    lipid: {
      summary: 'LDL cholesterol above target',
      data: 'Total cholesterol: 5.9 mmol/L\nLDL: 3.8 mmol/L\nHDL: 1.1 mmol/L\nTriglycerides: 1.7 mmol/L',
    },
    hba1c: {
      summary: 'Glycaemic control at target',
      data: 'HbA1c: 6.8% (51 mmol/mol)',
    },
    thyroid: {
      summary: 'Euthyroid',
      data: 'TSH: 2.1 mIU/L\nFree T4: 14 pmol/L',
    },
    urinalysis: {
      summary: 'No significant abnormality',
      data: 'Colour: Straw\npH: 6.0\nProtein: Negative\nBlood: Negative\nNitrites: Negative',
    },
    liver: {
      summary: 'Mildly raised transaminases',
      data: 'ALT: 62 U/L\nAST: 45 U/L\nAlkaline phosphatase: 88 U/L\nBilirubin: 14 µmol/L',
    },
    renal: {
      summary: 'Renal function stable',
      data: 'Urea: 5.6 mmol/L\nCreatinine: 92 µmol/L\neGFR: 82 mL/min',
    },
    dengue: {
      summary: 'Dengue NS1 negative',
      data: 'Dengue NS1 antigen: Not detected',
    },
    'chest-xray': {
      summary: 'Clear chest radiograph',
      data: 'Lungs clear. No focal consolidation or pleural effusion. Cardiac silhouette normal.',
    },
    ecg: {
      summary: 'Normal sinus rhythm',
      data: 'Rate 72 bpm. Sinus rhythm. Normal axis, intervals and ST segments.',
    },
  };

  const labTests = labStatuses.map((status, index) => {
    const catalog = LAB_CATALOG[index % LAB_CATALOG.length];
    const result = labResults[catalog.key];
    const daysAgo =
      status === 'VERIFIED'
        ? index % 4
        : status === 'CANCELLED'
          ? 2 + (index % 3)
          : index % 2;
    const createdAt = clampToNow(
      atLocalTime(
        addDays(today, -daysAgo),
        8 + (index % 7),
        (index * 11) % 60,
      ),
      now,
    );
    const collectedAt =
      status === 'REQUESTED' || status === 'CANCELLED'
        ? null
        : clampToNow(new Date(createdAt.getTime() + 45 * 60 * 1000), now);
    const resultedAt =
      status === 'COMPLETED' || status === 'VERIFIED'
        ? clampToNow(
            new Date((collectedAt ?? createdAt).getTime() + 2 * 60 * 60 * 1000),
            now,
          )
        : null;
    const verifiedAt =
      status === 'VERIFIED' && resultedAt
        ? clampToNow(new Date(resultedAt.getTime() + 30 * 60 * 1000), now)
        : null;

    return {
      id: `${DEMO_PREFIX}lab-${String(index + 1).padStart(2, '0')}`,
      patientId: patientIds[(index * 2) % patientIds.length],
      doctorId: doctorList[index % doctorList.length].id,
      catalogId: `${DEMO_PREFIX}lab-catalog-${catalog.key}`,
      testName: catalog.name,
      category: catalog.category,
      sampleType: catalog.sampleType,
      priority:
        index === 0 ? 'STAT' : index === 1 || index === 4 ? 'URGENT' : 'ROUTINE',
      status,
      notes:
        index === 0
          ? 'Repeat sample alongside the emergency admission workup.'
          : index === 7
            ? 'Patient fasting since midnight.'
            : null,
      resultSummary: resultedAt ? result.summary : null,
      resultData: resultedAt ? result.data : null,
      referenceRange: catalog.referenceRange,
      price: catalog.price,
      collectedAt,
      resultedAt,
      verifiedAt,
      verifiedById: status === 'VERIFIED' ? adminUser.id : null,
      cancelReason:
        status === 'CANCELLED'
          ? 'Duplicate request raised during the clinic visit.'
          : null,
      cancelledAt:
        status === 'CANCELLED'
          ? clampToNow(
              new Date(createdAt.getTime() + 20 * 60 * 1000),
              now,
            )
          : null,
      createdAt,
    };
  });

  await prisma.labTest.createMany({ data: labTests });

  const admissionPlans = [
    {
      patientId: `${DEMO_PREFIX}patient-001`,
      wardId: 'demo-ward-3',
      bedLabel: '12A',
      admittedDaysAgo: 4,
      status: 'ADMITTED',
      dischargedDaysAgo: null,
      doctorKey: 'anushka',
      reason: 'Chest pain evaluation with continuous cardiac monitoring.',
      expectedInDays: 2,
    },
    {
      patientId: `${DEMO_PREFIX}patient-004`,
      wardId: 'demo-ward-5',
      bedLabel: '08B',
      admittedDaysAgo: 2,
      status: 'ADMITTED',
      dischargedDaysAgo: null,
      doctorKey: 'dinesh',
      reason: 'Post-operative recovery following laparoscopic surgery.',
      expectedInDays: 3,
    },
    {
      patientId: `${DEMO_PREFIX}patient-008`,
      wardId: 'demo-ward-icu',
      bedLabel: '02',
      admittedDaysAgo: 1,
      status: 'ADMITTED',
      dischargedDaysAgo: null,
      doctorKey: 'ruwan',
      reason: 'Respiratory distress requiring high-dependency monitoring.',
      expectedInDays: null,
    },
    {
      patientId: `${DEMO_PREFIX}patient-011`,
      wardId: 'demo-ward-2',
      bedLabel: '06C',
      admittedDaysAgo: 9,
      status: 'DISCHARGED',
      dischargedDaysAgo: 6,
      doctorKey: 'malini',
      reason: 'Postnatal care and newborn observation.',
      expectedInDays: null,
    },
    {
      patientId: `${DEMO_PREFIX}patient-016`,
      wardId: 'demo-ward-4',
      bedLabel: '15A',
      admittedDaysAgo: 14,
      status: 'DISCHARGED',
      dischargedDaysAgo: 10,
      doctorKey: 'ishara',
      reason: 'Acute asthma exacerbation with nebuliser therapy.',
      expectedInDays: null,
    },
    {
      patientId: `${DEMO_PREFIX}patient-002`,
      wardId: 'demo-ward-3',
      bedLabel: '13A',
      admittedDaysAgo: 0,
      status: 'ADMITTED',
      dischargedDaysAgo: null,
      doctorKey: 'anushka',
      reason: 'Observation following a syncopal episode at home.',
      expectedInDays: 1,
    },
  ];

  const admissionRows = admissionPlans.map((plan, index) => {
    const ward = WARDS.find((entry) => entry.id === plan.wardId)!;
    const admissionDate = atLocalTime(
      addDays(today, -plan.admittedDaysAgo),
      14,
    );
    const dischargeDate =
      plan.dischargedDaysAgo === null
        ? null
        : atLocalTime(addDays(today, -plan.dischargedDaysAgo), 11);
    const stayDays = dischargeDate
      ? Math.max(
          1,
          Math.ceil(
            (dischargeDate.getTime() - admissionDate.getTime()) / 86_400_000,
          ),
        )
      : null;

    return {
      id: `${DEMO_PREFIX}admission-${index + 1}`,
      patientId: plan.patientId,
      wardId: wardIds.get(plan.wardId)!,
      bedId: bedIds.get(`${plan.wardId}:${plan.bedLabel}`)!,
      doctorId: doctorIds.get(plan.doctorKey)!,
      roomNumber: `${ward.name} · ${plan.bedLabel}`,
      reason: plan.reason,
      admissionDate,
      expectedDischargeDate:
        plan.expectedInDays === null
          ? null
          : atLocalTime(addDays(today, plan.expectedInDays), 12),
      dischargeDate,
      dischargeSummary:
        plan.status === 'DISCHARGED'
          ? 'Recovered well during the stay. Discharged with follow-up instructions and medication counselling.'
          : null,
      billingAmount:
        stayDays === null
          ? null
          : Math.round(stayDays * ward.dailyRate * 100) / 100,
      status: plan.status,
    };
  });

  await prisma.admission.createMany({ data: admissionRows });

  await prisma.admissionNote.createMany({
    data: [
      {
        id: `${DEMO_PREFIX}admission-note-1`,
        admissionId: `${DEMO_PREFIX}admission-1`,
        note: 'Admitted via the emergency department. ECG shows no acute changes; troponin requested and telemetry monitoring started.',
        recordedById: adminUser.id,
        recordedAt: atLocalTime(addDays(today, -4), 15, 10),
      },
      {
        id: `${DEMO_PREFIX}admission-note-2`,
        admissionId: `${DEMO_PREFIX}admission-1`,
        note: 'Pain settled overnight. Mobilising independently and tolerating a light diet. Repeat troponin is negative.',
        recordedById: adminUser.id,
        recordedAt: atLocalTime(addDays(today, -2), 8, 30),
      },
      {
        id: `${DEMO_PREFIX}admission-note-3`,
        admissionId: `${DEMO_PREFIX}admission-3`,
        note: 'Oxygen requirement reduced to 2 L/min. Awaiting physiotherapy review before stepping down to the ward.',
        recordedById: adminUser.id,
        recordedAt: atLocalTime(addDays(today, 0), 7, 45),
      },
    ],
  });

  await prisma.admissionTransfer.create({
    data: {
      id: `${DEMO_PREFIX}admission-transfer-1`,
      admissionId: `${DEMO_PREFIX}admission-3`,
      fromWardName: 'Ward 3',
      fromBedLabel: '13B',
      toWardName: 'Intensive Care',
      toBedLabel: '02',
      reason: 'Escalated for continuous monitoring after desaturation.',
      transferredAt: atLocalTime(addDays(today, -1), 16, 20),
    },
  });

  const invoiceStatuses = ['PAID', 'UNPAID', 'UNPAID', 'PAID'];
  for (let index = 0; index < 22; index += 1) {
    const daysAgo = index % 30;
    const status = invoiceStatuses[index % invoiceStatuses.length];
    const createdAt = clampToNow(
      atLocalTime(addDays(today, -daysAgo), 10, 30),
      now,
    );
    const patientId = patientIds[(index * 3) % patientIds.length];
    const items = [
      { description: 'Consultation charge', amount: 3500 },
      ...(index % 2 === 0
        ? [{ description: 'Laboratory investigation', amount: 4800 }]
        : []),
      ...(index % 5 === 0
        ? [{ description: 'Pharmacy dispensing', amount: 2750 }]
        : []),
      ...(index % 7 === 0
        ? [{ description: 'Inpatient accommodation', amount: 45000 }]
        : []),
    ];
    const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
    const paidAmount =
      status === 'PAID'
        ? totalAmount
        : index % 4 === 1
          ? Math.round(totalAmount * 0.4)
          : 0;
    const paidAt =
      paidAmount > 0
        ? clampToNow(
            daysAgo === 0
              ? new Date(now.getTime() - (index + 1) * 12 * 60 * 1000)
              : atLocalTime(
                  addDays(today, -Math.max(0, daysAgo - (index % 2))),
                  11 + (index % 5),
                ),
            now,
          )
        : null;

    await prisma.invoice.create({
      data: {
        id: `${DEMO_PREFIX}invoice-${String(index + 1).padStart(2, '0')}`,
        invoiceNumber: `INV-${new Date().getFullYear()}-DEMO-${String(index + 1).padStart(4, '0')}`,
        patientId,
        totalAmount,
        status,
        createdAt,
        items: {
          create: items.map((item, position) => ({
            id: `${DEMO_PREFIX}invitem-${index + 1}-${position + 1}`,
            description: item.description,
            category: item.description.startsWith('Consultation')
              ? 'CONSULTATION'
              : item.description.startsWith('Laboratory')
                ? 'LABORATORY'
                : item.description.startsWith('Pharmacy')
                  ? 'PHARMACY'
                  : item.description.startsWith('Inpatient')
                    ? 'ADMISSION'
                    : 'OTHER',
            quantity: 1,
            unitPrice: item.amount,
            amount: item.amount,
          })),
        },
        ...(paidAt && paidAmount > 0
          ? {
              payments: {
                create: {
                  id: `${DEMO_PREFIX}payment-${index + 1}`,
                  amount: paidAmount,
                  paymentMethod:
                    index % 3 === 0
                      ? 'CARD'
                      : index % 3 === 1
                        ? 'CASH'
                        : 'BANK',
                  paidAt,
                },
              },
            }
          : {}),
      },
    });
  }

  const staffSummary = await seedStaffDemo(prisma);

  console.log(
    `Demo data refreshed: ${patients.length} patients, ${appointments.length} appointments, ${medicalRecords.length} records, ${labTests.length} lab tests, 22 invoices.`,
  );
  console.log(
    `Demo staff refreshed: ${staffSummary.staff} staff accounts, ${staffSummary.attendance} attendance records, ${staffSummary.leaves} leave records.`,
  );
  console.log(
    `Database had ${patientCountBefore} patient record(s) before the demo seed replaced its own data.`,
  );
  console.log(
    `Demo accounts: ${DEMO_ADMIN_EMAIL} (administrator), ${DOCTORS.length} doctors and ${staffSummary.staff} staff, all using password ${DEMO_PASSWORD}`,
  );
}

function isConnectionDrop(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  return code === 'P1017' || code === 'P2028';
}

async function run() {
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      await main();
      return;
    } catch (error) {
      if (attempt === 2 || !isConnectionDrop(error)) throw error;

      console.warn(
        'Supabase dropped the connection mid-seed; retrying once from the start...',
      );
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
}

run()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
