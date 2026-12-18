import { z } from 'zod';

/** `:id` de la ruta: los ids de usuario son UUID. */
export const userIdSchema = z.uuid();
