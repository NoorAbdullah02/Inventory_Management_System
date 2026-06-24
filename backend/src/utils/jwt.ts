import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../config/env.js";

export interface AuthPayload extends JwtPayload {
  userId: number;
  email: string;
}

export function signToken(payload: { userId: number; email: string }): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"],
  });
}

export function verifyToken(token: string): AuthPayload {
  return jwt.verify(token, env.jwtSecret) as AuthPayload;
}
