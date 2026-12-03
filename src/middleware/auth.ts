import { NextFunction, Request, Response } from "express";
import { db } from "../db/index.ts";
import { users } from "../db/schema.ts";
import { hasPermission, Permission } from "../lib/rbac.ts";

export interface AuthenticatedDbUser {
  id: string;
  uid: string;
  email: string;
  displayName: string | null;
  role: string;
  organizationId: string | null;
  activeCompanyId: string | null;
  preferredLanguage: string;
}

export interface AuthRequest extends Request {
  dbUser?: AuthenticatedDbUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const [existingUser] = await db.select().from(users).limit(1);
    req.dbUser = existingUser
      ? {
          id: existingUser.id,
          uid: existingUser.uid,
          email: existingUser.email,
          displayName: existingUser.displayName,
          role: existingUser.role,
          organizationId: existingUser.organizationId,
          activeCompanyId: existingUser.activeCompanyId,
          preferredLanguage: existingUser.preferredLanguage,
        }
      : {
          id: "00000000-0000-0000-0000-000000000000",
          uid: "public",
          email: "public@localhost",
          displayName: "Public Workspace",
          role: "Super Admin",
          organizationId: null,
          activeCompanyId: null,
          preferredLanguage: "id",
        };
    next();
  } catch {
    res.status(503).json({ error: "Workspace database is temporarily unavailable." });
  }
};

export const requirePermission = (permission: Permission) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    if (!hasPermission(req.dbUser.role, permission)) {
      return res.status(403).json({
        error: `Forbidden: Role '${req.dbUser.role}' lacks '${permission}' permission`,
      });
    }
    next();
  };
};
