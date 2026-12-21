import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { CookieOptions, Request, Response } from 'express';
import {
  REFRESH_COOKIE_PATH,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_TTL_MS,
  REMEMBER_ME_COOKIE,
} from './auth.constants';
import { AuthService } from './auth.service';
import type { AuthenticatedUser } from './auth.types';
import { CurrentUser } from './current-user.decorator';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { Public } from './public.decorator';
import { SkipAudit } from '../common/audit/skip-audit.decorator';
import {
  AVATAR_UPLOAD_MAX_BYTES,
  AVATAR_UPLOAD_MIME_TYPES,
  type ImageUpload,
} from '../cloudinary/cloudinary.service';

type RequestWithCookies = Request & {
  cookies?: Record<string, string>;
};
@SkipAudit()

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rememberMe = dto.rememberMe === true;
    const session = await this.auth.login(dto);

    this.setSessionCookies(res, session.refreshToken, rememberMe);

    return { accessToken: session.accessToken, user: session.user };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: RequestWithCookies,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rememberMe = req.cookies?.[REMEMBER_ME_COOKIE] === '1';
    const session = await this.auth.refresh(
      req.cookies?.[REFRESH_TOKEN_COOKIE],
      rememberMe,
    );

    this.setSessionCookies(res, session.refreshToken, rememberMe);

    return { accessToken: session.accessToken, user: session.user };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: RequestWithCookies,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logout(req.cookies?.[REFRESH_TOKEN_COOKIE]);
    this.clearSessionCookies(res);

    return { success: true };
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.changePassword(user.id, dto);
    this.clearSessionCookies(res);

    return { message: 'Password changed. Please sign in again.' };
  }

  @Get('me')
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Patch('profile')
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.auth.updateProfile(user.id, dto);
  }

  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: AVATAR_UPLOAD_MAX_BYTES, files: 1 },
      fileFilter: (_request, file, callback) => {
        if (!AVATAR_UPLOAD_MIME_TYPES.includes(file.mimetype)) {
          callback(
            new BadRequestException(
              'Photos must be a JPEG, PNG or WebP image',
            ),
            false,
          );
          return;
        }

        callback(null, true);
      },
    }),
  )
  uploadAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file?: ImageUpload,
  ) {
    return this.auth.updateAvatar(user.id, file);
  }

  @Delete('avatar')
  removeAvatar(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.removeAvatar(user.id);
  }

  private setSessionCookies(
    res: Response,
    refreshToken: string,
    rememberMe: boolean,
  ) {
    const options = this.refreshCookieOptions(rememberMe);
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, options);
    res.cookie(REMEMBER_ME_COOKIE, rememberMe ? '1' : '0', options);
  }

  private clearSessionCookies(res: Response) {
    const options = { path: REFRESH_COOKIE_PATH };
    res.clearCookie(REFRESH_TOKEN_COOKIE, options);
    res.clearCookie(REMEMBER_ME_COOKIE, options);
  }

  private refreshCookieOptions(rememberMe = false): CookieOptions {
    const isProduction = process.env.NODE_ENV === 'production';
    const options: CookieOptions = {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: REFRESH_COOKIE_PATH,
    };

    // Without "remember me" the cookies live only for the browser session.
    if (rememberMe) {
      options.maxAge = REFRESH_TOKEN_TTL_MS;
    }

    return options;
  }
}