import { z } from 'zod';

/** Campos de usuario compartidos por los DTO de creación y edición. */
export const userNameSchema = z.string().trim().min(2).max(120);

/** Se guarda en minúsculas: el login no distingue mayúsculas. */
export const userEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(254));

/** Teléfono para WhatsApp, ej. +56912345678. Se quitan espacios y guiones. */
export const userPhoneSchema = z
  .string()
  .transform((value) => value.replace(/[\s\-()]/g, ''))
  .pipe(
    z
      .string()
      .regex(/^\+?[0-9]{8,15}$/, 'Teléfono inválido (ej. +56912345678)'),
  )
  .nullable();

/** Mínimo 8 y máximo 128 caracteres, sin otras exigencias. Sin trim: los espacios cuentan. */
export const userPasswordSchema = z.string().min(8).max(128);

export const userRoleIdSchema = z.number().int().positive().max(32767);
