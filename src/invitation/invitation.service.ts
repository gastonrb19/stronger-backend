import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import type { LoginResponse } from '../auth/interfaces/auth.interface.js';
import { isUniqueViolation } from '../common/database-errors.js';
import { todayIn } from '../common/dates.js';
import type { Env } from '../config/env.js';
import { UserInfo } from '../user/entities/user-info.entity.js';
import { User } from '../user/entities/user.entity.js';
import { toUserResponse } from '../user/user.mapper.js';
import type { CreateInvitationDto } from './dto/create-invitation.dto.js';
import type { ListInvitationsDto } from './dto/list-invitations.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import { Invitation } from './entities/invitation.entity.js';
import { INVITATION_TTL_MS } from './invitation.constants.js';
import {
  invitationStatus,
  toInvitationResponse,
  toPublicInvitationResponse,
} from './invitation.mapper.js';
import type {
  CreatedInvitationResponse,
  InvitationResponse,
  PublicInvitationResponse,
} from './interfaces/invitation.interface.js';

/** SHA-256 en hex: lo único que se guarda del token. */
export function hashInvitationToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class InvitationService {
  constructor(
    @InjectRepository(Invitation)
    private readonly invitations: Repository<Invitation>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectDataSource() private readonly db: DataSource,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** I1–I3: token aleatorio de 32 bytes, de un solo uso, que vence en 7 días. */
  async create(
    dto: CreateInvitationDto,
    adminId: string,
  ): Promise<CreatedInvitationResponse> {
    const token = randomBytes(32).toString('base64url');
    const invitation = await this.invitations.save(
      this.invitations.create({
        tokenHash: hashInvitationToken(token),
        email: dto.email ?? null,
        name: dto.name ?? null,
        createdById: adminId,
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
        usedAt: null,
        usedById: null,
      }),
    );
    const base = this.config.get('INVITE_LINK_BASE', { infer: true });
    const url = `${base}?token=${encodeURIComponent(token)}`;
    return { ...toInvitationResponse(invitation), token, url };
  }

  async findAll(query: ListInvitationsDto): Promise<InvitationResponse[]> {
    const qb = this.invitations
      .createQueryBuilder('i')
      .orderBy('i.createdAt', 'DESC');
    if (query.status === 'pending')
      qb.where('i.usedAt IS NULL AND i.expiresAt > now()');
    if (query.status === 'used') qb.where('i.usedAt IS NOT NULL');
    if (query.status === 'expired')
      qb.where('i.usedAt IS NULL AND i.expiresAt <= now()');
    const now = new Date();
    return (await qb.getMany()).map((invitation) =>
      toInvitationResponse(invitation, now),
    );
  }

  /** Anula una invitación no usada. Las usadas se conservan como historial (409). */
  async remove(id: string): Promise<void> {
    // La condición va en el DELETE: no borra una que se esté usando en este momento.
    const result = await this.invitations.delete({ id, usedAt: IsNull() });
    if (result.affected) return;
    if (await this.invitations.existsBy({ id })) {
      throw new ConflictException(
        'La invitación ya se usó: se conserva como historial',
      );
    }
    throw new NotFoundException(`Invitación ${id} no encontrada`);
  }

  /** Lo que ve la app al abrir el enlace (I4). 404 si no existe; 410 si venció o se usó. */
  async findByToken(token: string): Promise<PublicInvitationResponse> {
    const invitation = await this.invitations.findOneBy({
      tokenHash: hashInvitationToken(token),
    });
    this.assertUsable(invitation);
    return toPublicInvitationResponse(invitation);
  }

  /**
   * El alumno crea su cuenta (I5–I7). Todo en una transacción: marcar la
   * invitación como usada (escritura condicional), crear el usuario y su ficha.
   * Si algo falla, la invitación sigue disponible.
   */
  async register(dto: RegisterDto): Promise<LoginResponse> {
    // El hash es la parte lenta: fuera de la transacción.
    const passwordHash = await this.passwordHasher.hash(dto.password);
    const tokenHash = hashInvitationToken(dto.token);
    let userId: string;
    try {
      userId = await this.db.transaction((manager) =>
        this.registerInTransaction(manager, tokenHash, dto, passwordHash),
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Ya existe una cuenta con ese correo');
      }
      throw error;
    }
    const user = await this.users.findOneOrFail({
      where: { id: userId },
      relations: { role: true },
    });
    const issued = await this.tokens.issue(user.id, { method: 'password' });
    return { tokenType: 'Bearer', ...issued, user: toUserResponse(user) };
  }

  private async registerInTransaction(
    manager: EntityManager,
    tokenHash: string,
    dto: RegisterDto,
    passwordHash: string,
  ): Promise<string> {
    // De dos registros simultáneos con el mismo enlace, solo uno pasa esta línea.
    const [claimed] = await manager.query<
      [{ id: string; email: string | null }[], number]
    >(
      `UPDATE invitations SET used_at = now()
       WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()
       RETURNING id, email`,
      [tokenHash],
    );
    const invitation = claimed[0];
    if (!invitation) {
      this.assertUsable(await manager.findOneBy(Invitation, { tokenHash }));
      throw new GoneException('La invitación ya no está disponible');
    }
    // I7: si la invitación tiene correo, el registro debe usar ese correo.
    if (invitation.email && invitation.email !== dto.email) {
      throw new BadRequestException('Esta invitación es para otro correo');
    }

    const [{ id: userId }] = await manager.query<{ id: string }[]>(
      `INSERT INTO users (role_id, name, email, phone, password_hash)
       SELECT id, $1, $2, $3, $4 FROM roles WHERE name = 'student'
       RETURNING id`,
      [dto.name, dto.email, dto.phone ?? null, passwordHash],
    );
    await manager.update(
      Invitation,
      { id: invitation.id },
      { usedById: userId },
    );
    // I6: la ficha nace con la fecha de ingreso de hoy (hora de Chile).
    await manager.insert(UserInfo, {
      userId,
      joinedAt: todayIn(this.config.get('APP_TZ', { infer: true })),
    });
    return userId;
  }

  /** 404 si no existe, 410 si ya se usó o venció. */
  private assertUsable(
    invitation: Invitation | null,
  ): asserts invitation is Invitation {
    if (!invitation) throw new NotFoundException('Invitación no válida');
    const status = invitationStatus(invitation);
    if (status === 'used') throw new GoneException('Esta invitación ya se usó');
    if (status === 'expired')
      throw new GoneException('Esta invitación venció; pide una nueva');
  }
}
