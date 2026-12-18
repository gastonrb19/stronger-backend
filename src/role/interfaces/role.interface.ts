/** Lo que la API devuelve de un rol (nunca la entidad de TypeORM directamente). */
export interface RoleResponse {
  id: number;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}
