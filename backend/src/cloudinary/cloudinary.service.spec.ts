import type { ConfigService } from '@nestjs/config';
import { CloudinaryService } from './cloudinary.service';

function service(env: Record<string, string | undefined>) {
  const config = {
    get: (key: string) => env[key],
  } as unknown as ConfigService;

  return new CloudinaryService(config);
}

const validFile = {
  originalname: 'me.png',
  mimetype: 'image/png',
  size: 1024,
  buffer: Buffer.from('fake-image-bytes'),
};

describe('CloudinaryService', () => {
  it('stays disabled without credentials', () => {
    const cloudinary = service({});
    expect(cloudinary.isEnabled()).toBe(false);
  });

  it('parses a single CLOUDINARY_URL into usable credentials', () => {
    const cloudinary = service({
      CLOUDINARY_URL:
        'cloudinary://123456789:secret-value@demo-cloud',
    });

    expect(cloudinary.isEnabled()).toBe(true);
  });

  it('enables uploads from the individual credentials', () => {
    const cloudinary = service({
      CLOUDINARY_CLOUD_NAME: 'demo-cloud',
      CLOUDINARY_API_KEY: '123456789',
      CLOUDINARY_API_SECRET: 'secret-value',
    });

    expect(cloudinary.isEnabled()).toBe(true);
  });

  it('rejects a missing or non-image file before upload', async () => {
    const cloudinary = service({});

    await expect(cloudinary.uploadAvatar(undefined, 'avatars')).rejects.toThrow(
      'Choose a photo to upload',
    );

    await expect(
      cloudinary.uploadAvatar(
        { ...validFile, mimetype: 'application/pdf' },
        'avatars',
      ),
    ).rejects.toThrow('Photos must be a JPEG, PNG or WebP image');
  });

  it('reports a clear message when credentials are missing', async () => {
    const cloudinary = service({});

    await expect(
      cloudinary.uploadAvatar(validFile, 'avatars'),
    ).rejects.toThrow(
      'Photo uploads are not configured yet. Add CLOUDINARY_URL to backend/.env.',
    );
  });
});