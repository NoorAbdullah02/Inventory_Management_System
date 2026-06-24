import "dotenv/config";

function required(key: string, fallback?: string): string {
  const v = process.env[key] ?? fallback;
  if (!v) {
    // We don't throw here so that `tsc`/build can run without a populated .env.
    // The server itself validates at boot.
    return fallback ?? "";
  }
  return v;
}

export const env = {
  databaseUrl: required("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/smartstock"),
  jwtSecret: required("JWT_SECRET", "dev-insecure-secret-change-me"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  clientUrl: process.env.CLIENT_URL ?? "http://localhost:5173",
  uploadDir: process.env.UPLOAD_DIR ?? "uploads",
};

export const isProd = env.nodeEnv === "production";
