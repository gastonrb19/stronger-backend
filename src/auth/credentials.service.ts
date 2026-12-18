import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PasswordHasher } from '@nestjs/authentication';
import { Repository } from 'typeorm';
import { User } from '../user/entities/user.entity.js';

@Injectable()
export class CredentialsService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  /**
   * El usuario si el correo y la contraseña son correctos y está activo; si no, null.
   * Siempre verifica un hash (uno falso si el correo no existe), así un correo
   * inexistente tarda lo mismo que una contraseña errónea (regla A1).
   */
  async verify(email: string, password: string): Promise<User | null> {
    const found = await this.users.findOne({
      where: { email },
      relations: { role: true },
    });
    const valid = await this.passwordHasher.verify(
      password,
      found?.passwordHash,
    );
    if (!valid || !found || !found.active) return null;
    if (this.passwordHasher.needsRehash(found.passwordHash)) {
      await this.users.update(
        { id: found.id },
        { passwordHash: await this.passwordHasher.hash(password) },
      );
    }
    return found;
  }
}
