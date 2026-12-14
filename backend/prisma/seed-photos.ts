import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { v2 as cloudinary } from 'cloudinary';
import { PrismaClient } from '../generated/prisma/client';

// Uploads a real demo portrait for every account that does not have a photo
// yet — staff users (User.avatarUrl) and patients (Patient.photoUrl) — so the
// Cloudinary folder layout can be verified. Safe to re-run: accounts with a
// photo are skipped, and uploads replace the same deterministic asset.
//
// Portraits come from randomuser.me (free, real-people photo set).

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const FOLDER_ROOT = process.env.CLOUDINARY_FOLDER?.trim() || 'Hospital MS';
const CLOUDINARY_URL_PATTERN = /^cloudinary:\/\/([^:]+):([^@]+)@([^/]+)\/?$/;

function configureCloudinary() {
  const url = process.env.CLOUDINARY_URL?.trim();

  if (url) {
    const match = CLOUDINARY_URL_PATTERN.exec(url);

    if (!match) {
      throw new Error('CLOUDINARY_URL is set but could not be parsed.');
    }

    cloudinary.config({
      cloud_name: match[3],
      api_key: match[1],
      api_secret: decodeURIComponent(match[2]),
      secure: true,
    });
    return;
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
    return;
  }

  throw new Error(
    'Cloudinary is not configured. Add CLOUDINARY_URL to backend/.env.',
  );
}

// Deterministic portrait per account (gender-matched where known).
function portraitUrl(gender: string | null, index: number) {
  const set = (gender ?? '').trim().toLowerCase().startsWith('f')
    ? 'women'
    : 'men';
  const number = (index % 90) + 1;
  return `https://randomuser.me/api/portraits/${set}/${number}.jpg`;
}

function uploadBuffer(buffer: Buffer, category: string, publicId: string) {
  return new Promise<{ url: string; publicId: string }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${FOLDER_ROOT}/${category}`,
        public_id: publicId,
        resource_type: 'image',
        transformation: [
          { width: 256, height: 256, crop: 'fill', gravity: 'face' },
          { quality: 'auto', fetch_format: 'auto' },
        ],
        overwrite: true,
        invalidate: true,
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload failed'));
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );

    stream.end(buffer);
  });
}

async function download(url: string) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not download ${url} (${response.status})`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function main() {
  configureCloudinary();

  const users = await prisma.user.findMany({
    orderBy: { email: 'asc' },
    select: {
      id: true,
      email: true,
      gender: true,
      avatarUrl: true,
      avatarPublicId: true,
    },
  });

  const missingUsers = users.filter((user) => !user.avatarUrl);
  console.log(
    `Uploading ${missingUsers.length} staff portraits to "${FOLDER_ROOT}/avatars" ` +
      `(${users.length - missingUsers.length} already have one)…\n`,
  );

  let index = 0;
  for (const user of missingUsers) {
    const source = portraitUrl(user.gender, index);
    index += 1;

    try {
      const buffer = await download(source);
      const image = await uploadBuffer(
        buffer,
        'avatars',
        `user-${user.id}`,
      );

      await prisma.user.update({
        where: { id: user.id },
        data: { avatarUrl: image.url, avatarPublicId: image.publicId },
      });

      if (
        user.avatarPublicId &&
        user.avatarPublicId !== image.publicId
      ) {
        await cloudinary.uploader.destroy(user.avatarPublicId).catch(() => {});
      }

      console.log(`✓ ${user.email} → ${image.publicId}`);
    } catch (error) {
      console.error(
        `✗ ${user.email}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  const patients = await prisma.patient.findMany({
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      gender: true,
      photoUrl: true,
      photoPublicId: true,
    },
  });

  const missingPatients = patients.filter((patient) => !patient.photoUrl);
  console.log(
    `\nUploading ${missingPatients.length} patient portraits to "${FOLDER_ROOT}/patients" ` +
      `(${patients.length - missingPatients.length} already have one)…\n`,
  );

  let patientIndex = 0;
  for (const patient of missingPatients) {
    const source = portraitUrl(patient.gender, patientIndex);
    patientIndex += 1;

    try {
      const buffer = await download(source);
      const image = await uploadBuffer(
        buffer,
        'patients',
        `patient-${patient.id}`,
      );

      await prisma.patient.update({
        where: { id: patient.id },
        data: { photoUrl: image.url, photoPublicId: image.publicId },
      });

      if (
        patient.photoPublicId &&
        patient.photoPublicId !== image.publicId
      ) {
        await cloudinary.uploader.destroy(patient.photoPublicId).catch(() => {});
      }

      console.log(
        `✓ ${patient.firstName} ${patient.lastName} → ${image.publicId}`,
      );
    } catch (error) {
      console.error(
        `✗ ${patient.firstName} ${patient.lastName}: ${
          error instanceof Error ? error.message : error
        }`,
      );
    }
  }

  for (const category of ['avatars', 'patients']) {
    const listing = await cloudinary.api.resources({
      type: 'upload',
      prefix: `${FOLDER_ROOT}/${category}`,
      max_results: 500,
    });

    console.log(
      `\nAssets now under "${FOLDER_ROOT}/${category}": ${listing.resources.length}`,
    );
    for (const resource of listing.resources) {
      console.log(`  - ${resource.public_id}`);
    }
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });