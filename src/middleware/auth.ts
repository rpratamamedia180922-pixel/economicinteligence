import { NextFunction, Request, Response } from "express";
import { DecodedIdToken } from "firebase-admin/auth";
import { adminAuth } from "../lib/firebase-admin.ts";
import { getOrCreateUser } from "../db/users.ts";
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
  user?: DecodedIdToken;
  dbUser?: AuthenticatedDbUser;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized: Missing bearer token" });
  }

  const token = authHeader.split("Bearer ")[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;

    const email = decodedToken.email ?? `${decodedToken.uid}@unknown.local`;
    const dbUser = await getOrCreateUser(
      decodedToken.uid,
      email,
      decodedToken.name
    );
    req.dbUser = dbUser;
    next();
  } catch (error) {
    console.error("Error verifying Firebase ID token:", error);
    return res.status(401).json({ error: "Unauthorized: Invalid or expired token" });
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
