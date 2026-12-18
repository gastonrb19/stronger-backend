import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  ApiBadRequestResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { errorResponseSchema } from '../common/dto/error-response.dto.js';
import { AuthService } from './auth.service.js';
import {
  loginResponseSchema,
  tokensResponseSchema,
} from './dto/auth-response.dto.js';
import { loginSchema, type LoginDto } from './dto/login.dto.js';
import {
  refreshTokenSchema,
  type RefreshTokenDto,
} from './dto/refresh-token.dto.js';
import type {
  LoginResponse,
  TokensResponse,
} from './interfaces/auth.interface.js';

@ApiTags('Auth')
@ApiBadRequestResponse({
  description: 'Datos inválidos',
  standardSchema: errorResponseSchema,
})
@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @ApiOperation({
    summary: 'Iniciar sesión',
    description:
      'Devuelve el par de tokens y el usuario. Máximo 7 intentos por minuto por IP, ' +
      'y 7 intentos fallidos por correo cada 15 minutos.',
  })
  @ApiOkResponse({
    description: 'Sesión iniciada',
    standardSchema: loginResponseSchema,
  })
  @ApiUnauthorizedResponse({
    description: 'Correo o contraseña incorrectos, o usuario desactivado',
    standardSchema: errorResponseSchema,
  })
  @ApiTooManyRequestsResponse({
    description: 'Demasiados intentos',
    standardSchema: errorResponseSchema,
  })
  login(@Body({ schema: loginSchema }) dto: LoginDto): Promise<LoginResponse> {
    return this.authService.login(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @ApiOperation({
    summary: 'Renovar los tokens',
    description:
      'Gasta el refreshToken y entrega un par nuevo. Reutilizar uno ya usado cierra la ' +
      'sesión de ese dispositivo (401) y obliga a iniciar sesión de nuevo.',
  })
  @ApiOkResponse({
    description: 'Tokens nuevos',
    standardSchema: tokensResponseSchema,
  })
  @ApiUnauthorizedResponse({
    description:
      'Token inválido, vencido, reutilizado o de un usuario desactivado',
    standardSchema: errorResponseSchema,
  })
  @ApiTooManyRequestsResponse({
    description: 'Demasiados intentos',
    standardSchema: errorResponseSchema,
  })
  refresh(
    @Body({ schema: refreshTokenSchema }) dto: RefreshTokenDto,
  ): Promise<TokensResponse> {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Cerrar sesión en este dispositivo',
    description:
      'Revoca el refreshToken. Responde 204 aunque el token no exista.',
  })
  @ApiNoContentResponse({ description: 'Sesión cerrada' })
  logout(
    @Body({ schema: refreshTokenSchema }) dto: RefreshTokenDto,
  ): Promise<void> {
    return this.authService.logout(dto.refreshToken);
  }
}
