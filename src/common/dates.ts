/** Fecha de hoy (YYYY-MM-DD) en la zona horaria del negocio, ej. America/Santiago. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // en-CA formatea como YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
