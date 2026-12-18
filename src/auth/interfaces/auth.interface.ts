import type { z } from 'zod';
import type {
  loginResponseSchema,
  tokensResponseSchema,
} from '../dto/auth-response.dto.js';

export type TokensResponse = z.infer<typeof tokensResponseSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
