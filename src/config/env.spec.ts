import { envFilePath, envSchema } from './env.js';

const base = {
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
};

describe('envSchema', () => {
  it('aplica los valores por defecto', () => {
    const env = envSchema.parse(base);
    expect(env).toMatchObject({
      NODE_ENV: 'development',
      HOST: '0.0.0.0',
      PORT: 3000,
      DATABASE_SSL: false,
      APP_TZ: 'America/Santiago',
      CORS_ORIGINS: [],
    });
  });

  it('convierte PORT y DATABASE_SSL desde texto', () => {
    expect(
      envSchema.parse({ ...base, PORT: '8080', DATABASE_SSL: 'true' }),
    ).toMatchObject({
      PORT: 8080,
      DATABASE_SSL: true,
    });
    // z.coerce.boolean() convertiría "false" en true: aquí debe quedar false.
    expect(
      envSchema.parse({ ...base, DATABASE_SSL: 'false' }).DATABASE_SSL,
    ).toBe(false);
  });

  it('separa CORS_ORIGINS por comas e ignora vacíos', () => {
    const env = envSchema.parse({
      ...base,
      CORS_ORIGINS: 'http://a.cl, http://b.cl,,',
    });
    expect(env.CORS_ORIGINS).toEqual(['http://a.cl', 'http://b.cl']);
  });

  it('rechaza una DATABASE_URL ausente o que no es postgres', () => {
    expect(envSchema.safeParse({}).success).toBe(false);
    expect(envSchema.safeParse({ DATABASE_URL: 'mysql://x' }).success).toBe(
      false,
    );
  });

  it('exige un JWT_ACCESS_SECRET de al menos 32 bytes', () => {
    const { JWT_ACCESS_SECRET: _, ...sinSecreto } = base;
    expect(envSchema.safeParse(sinSecreto).success).toBe(false);
    expect(
      envSchema.safeParse({ ...base, JWT_ACCESS_SECRET: 'x'.repeat(31) })
        .success,
    ).toBe(false);
  });

  it('rechaza un NODE_ENV desconocido', () => {
    expect(envSchema.safeParse({ ...base, NODE_ENV: 'staging' }).success).toBe(
      false,
    );
  });
});

describe('envFilePath', () => {
  it('usa .env.test en tests y .env en el resto', () => {
    expect(envFilePath('test')).toBe('.env.test');
    expect(envFilePath('development')).toBe('.env');
    expect(envFilePath('production')).toBe('.env');
  });
});
