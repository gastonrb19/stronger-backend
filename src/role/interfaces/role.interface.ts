import type { z } from 'zod';
import type { roleResponseSchema } from '../dto/role-response.dto.js';

/** Respuesta de la API para un rol (nunca la entidad de TypeORM). Fechas en ISO 8601 UTC. */
export type RoleResponse = z.infer<typeof roleResponseSchema>;
