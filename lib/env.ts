import { z } from "zod";

const envSchema = z.object({
  SFTP_HOST: z.string().min(1),
  SFTP_PORT: z.coerce.number().int().positive(),
  SFTP_USER: z.string().min(1),
  SFTP_PASSWORD: z.string().min(1),
  NEXT_PUBLIC_API_BASE_URL: z.string().url().optional().default("http://localhost:3000")
});

type Env = z.infer<typeof envSchema>;

let _parsed: Env | undefined;

function getEnv(): Env {
  if (!_parsed) {
    _parsed = envSchema.parse({
      SFTP_HOST: process.env.SFTP_HOST,
      SFTP_PORT: process.env.SFTP_PORT,
      SFTP_USER: process.env.SFTP_USER,
      SFTP_PASSWORD: process.env.SFTP_PASSWORD,
      NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL
    });
  }
  return _parsed;
}

export const env: Env = new Proxy({} as Env, {
  get(_target, key: string) {
    return getEnv()[key as keyof Env];
  }
});
