import { z } from 'zod';

/** Mensajes de validación de Zod en español (los ve la app móvil). Se importa una vez al arrancar. */
z.config(z.locales.es());
