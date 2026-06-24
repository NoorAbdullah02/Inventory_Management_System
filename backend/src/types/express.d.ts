import type { AuthPayload } from "../utils/jwt.js";

declare global {
  // eslint-disable-next-line no-var
  var __APP_DECLARED__: undefined;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthPayload;
  }
}

export {};
