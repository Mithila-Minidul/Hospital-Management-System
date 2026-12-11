import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';

export type CloudinaryImage = {
  url: string;
  publicId: string;
};

export type ImageUpload = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const AVATAR_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const AVATAR_UPLOAD_MAX_BYTES = AVATAR_MAX_BYTES;
export const AVATAR_UPLOAD_MIME_TYPES = AVATAR_MIME_TYPES;

// Cloudinary hosts keys in different shapes depending on the dashboard, so
// accept a single CLOUDINARY_URL or the individual credentials.
const CLOUDINARY_URL_PATTERN =
  /^cloudinary:\/\/([^:]+):([^@]+)@([^/]+)\/?$/;

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly enabled: boolean;
  private readonly folderRoot: string;

  constructor(private readonly config: ConfigService) {
    this.folderRoot =
      this.config.get<string>('CLOUDINARY_FOLDER')?.trim() || 'Hospital MS';

    const url = this.config.get<string>('CLOUDINARY_URL')?.trim();
    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME')?.trim();
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY')?.trim();
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET')?.trim();

    let enabled = false;

    if (url) {
      const match = CLOUDINARY_URL_PATTERN.exec(url);

      if (match) {
        cloudinary.config({
          cloud_name: match[3],
          api_key: match[1],
          api_secret: decodeURIComponent(match[2]),
          secure: true,
        });
        enabled = true;
      } else {
        this.logger.warn(
          'CLOUDINARY_URL is set but could not be parsed; image uploads stay disabled.',
        );
      }
    } else if (cloudName && apiKey && apiSecret) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
      enabled = true;
    }

    this.enabled = enabled;

    if (!enabled) {
      this.logger.log(
        'Cloudinary credentials are not configured; image uploads are disabled.',
      );
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  async uploadAvatar(
    file: ImageUpload | undefined,
    category: string,
  ): Promise<CloudinaryImage> {
    this.assertFile(file);
    this.assertConfigured();

    const folder = `${this.folderRoot}/${category}`;

    return new Promise<CloudinaryImage>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [
            { width: 480, height: 480, crop: 'fill', gravity: 'face' },
            { quality: 'auto', fetch_format: 'auto' },
          ],
          overwrite: false,
        },
        (error, result) => {
          if (error || !result) {
            this.logger.error('Cloudinary upload failed', error?.message);
            reject(
              new ServiceUnavailableException(
                'The photo could not be uploaded. Please try again.',
              ),
            );
            return;
          }

          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );

      stream.end(file!.buffer);
    });
  }

  async deleteImage(publicId: string | null | undefined): Promise<void> {
    if (!this.enabled || !publicId) return;

    try {
      await cloudinary.uploader.destroy(publicId);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'unknown error';
      this.logger.warn(`Could not delete Cloudinary image ${publicId}: ${message}`);
    }
  }

  private assertFile(
    file: ImageUpload | undefined,
  ): asserts file is ImageUpload {
    if (!file) {
      throw new BadRequestException('Choose a photo to upload');
    }

    if (!AVATAR_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        'Photos must be a JPEG, PNG or WebP image',
      );
    }

    if (file.size === 0) {
      throw new BadRequestException('The selected photo is empty');
    }

    if (file.size > AVATAR_MAX_BYTES) {
      throw new BadRequestException('Photos must be 5 MB or smaller');
    }
  }

  private assertConfigured() {
    if (!this.enabled) {
      throw new ServiceUnavailableException(
        'Photo uploads are not configured yet. Add CLOUDINARY_URL to backend/.env.',
      );
    }
  }
}

