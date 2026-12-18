import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { loginResponseSchema } from '../auth/dto/auth-response.dto.js';
import type { LoginResponse } from '../auth/interfaces/auth.interface.js';
import { errorResponseSchema } from '../common/dto/error-response.dto.js';
import { invitationTokenSchema } from './dto/invitation-params.dto.js';
import { publicInvitationResponseSchema } from './dto/invitation-response.dto.js';
import { registerSchema, type RegisterDto } from './dto/register.dto.js';
import { InvitationService } from './invitation.service.js';
import type { PublicInvitationResponse } from './interfaces/invitation.interface.js';

const notFound = {
  description: 'Invitación no válida',
  standardSchema: errorResponseSchema,
};
const gone = {
  description: 'La invitación ya se usó o venció',
  standardSchema: errorResponseSchema,
};

/** Rutas públicas de la invitación: las usa el alumno antes de tener cuenta. */
@ApiTags('Invitaciones')
@ApiBadRequestResponse({
  description: 'Datos inválidos',
  standardSchema: errorResponseSchema,
})
@Public()
@Controller()
export class PublicInvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Get('invitations/:token')
  @ApiOperation({
    summary: 'Consultar una invitación por su token',
    description:
      'Al abrir el enlace. Si trae `email`, la app prellena el correo y el registro debe usarlo.',
  })
  @ApiParam({ name: 'token', description: 'Token de la invitación' })
  @ApiOkResponse({
    description: 'Invitación válida',
    standardSchema: publicInvitationResponseSchema,
  })
  @ApiNotFoundResponse(notFound)
  @ApiGoneResponse(gone)
  findByToken(
    @Param('token', { schema: invitationTokenSchema }) token: string,
  ): Promise<PublicInvitationResponse> {
    return this.invitationService.findByToken(token);
  }

  @Post('auth/register')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(ThrottlerGuard)
  @ApiTags('Auth')
  @ApiOperation({
    summary: 'Crear la cuenta de alumno con una invitación',
    description:
      'Gasta la invitación y deja la sesión iniciada (mismos datos que el login). Si la ' +
      'invitación tiene correo, se debe usar ese. Máximo 7 intentos por minuto por IP.',
  })
  @ApiCreatedResponse({
    description: 'Cuenta creada y sesión iniciada',
    standardSchema: loginResponseSchema,
  })
  @ApiNotFoundResponse(notFound)
  @ApiGoneResponse(gone)
  @ApiConflictResponse({
    description: 'Ya existe una cuenta con ese correo',
    standardSchema: errorResponseSchema,
  })
  @ApiTooManyRequestsResponse({
    description: 'Demasiados intentos',
    standardSchema: errorResponseSchema,
  })
  register(
    @Body({ schema: registerSchema }) dto: RegisterDto,
  ): Promise<LoginResponse> {
    return this.invitationService.register(dto);
  }
}
