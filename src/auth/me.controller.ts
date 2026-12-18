import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { errorResponseSchema } from '../common/dto/error-response.dto.js';
import { userResponseSchema } from '../user/dto/user-response.dto.js';
import type { UserResponse } from '../user/interfaces/user.interface.js';
import { toUserResponse } from '../user/user.mapper.js';
import { UserService } from '../user/user.service.js';
import { AuthService } from './auth.service.js';
import { tokensResponseSchema } from './dto/auth-response.dto.js';
import {
  changePasswordSchema,
  type ChangePasswordDto,
} from './dto/change-password.dto.js';
import { updateMeSchema, type UpdateMeDto } from './dto/update-me.dto.js';
import type { AuthenticatedUser } from './interfaces/authenticated-user.js';
import type { TokensResponse } from './interfaces/auth.interface.js';

/** El perfil del usuario con sesión (cualquier rol): solo sus propios datos. */
@ApiTags('Mi perfil')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'Sin sesión o token vencido',
  standardSchema: errorResponseSchema,
})
@ApiBadRequestResponse({
  description: 'Datos inválidos',
  standardSchema: errorResponseSchema,
})
@Can.Anyone()
@Controller('me')
export class MeController {
  constructor(
    private readonly userService: UserService,
    private readonly authService: AuthService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Ver mi perfil' })
  @ApiOkResponse({
    description: 'Mi usuario',
    standardSchema: userResponseSchema,
  })
  findMe(@CurrentUser() user: AuthenticatedUser): UserResponse {
    return toUserResponse(user);
  }

  @Patch()
  @ApiOperation({
    summary: 'Editar mi perfil',
    description:
      'Solo nombre y teléfono. El correo y el rol los cambia el admin.',
  })
  @ApiOkResponse({
    description: 'Mi usuario modificado',
    standardSchema: userResponseSchema,
  })
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: updateMeSchema }) dto: UpdateMeDto,
  ): Promise<UserResponse> {
    return this.userService.update(user.id, dto);
  }

  @Post('password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @ApiOperation({
    summary: 'Cambiar mi contraseña',
    description:
      'Exige la contraseña actual. Cierra las sesiones de los demás dispositivos y ' +
      'devuelve tokens nuevos para este.',
  })
  @ApiOkResponse({
    description: 'Tokens nuevos para este dispositivo',
    standardSchema: tokensResponseSchema,
  })
  @ApiTooManyRequestsResponse({
    description: 'Demasiados intentos',
    standardSchema: errorResponseSchema,
  })
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body({ schema: changePasswordSchema }) dto: ChangePasswordDto,
  ): Promise<TokensResponse> {
    return this.authService.changePassword(user, dto);
  }
}
