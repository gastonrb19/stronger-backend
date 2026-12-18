/** Nivel del alumno (en la app: Principiante, Intermedio, Avanzado). */
export const USER_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export type UserLevel = (typeof USER_LEVELS)[number];
