import { eq } from "drizzle-orm";
import { db } from "./index.ts";
import { companies, organizations, users } from "./schema.ts";

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const orgs = await db.select().from(organizations).limit(1);
    const defaultOrgId = orgs[0]?.id ?? null;

    const comps = await db.select().from(companies).limit(1);
    const defaultCompanyId = comps[0]?.id ?? null;

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email,
          displayName: displayName ?? existing[0].displayName,
          organizationId: existing[0].organizationId ?? defaultOrgId,
          activeCompanyId: existing[0].activeCompanyId ?? defaultCompanyId,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    // First user defaults to Super Admin if no users exist yet, otherwise CFO for immediate institutional access
    const anyUsers = await db.select({ id: users.id }).from(users).limit(1);
    const initialRole = anyUsers.length === 0 ? "Super Admin" : "CFO";

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? email.split("@")[0],
        role: initialRole,
        organizationId: defaultOrgId,
        activeCompanyId: defaultCompanyId,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error("Failed to get or create user:", error);
    throw new Error("Database user synchronization failed.", { cause: error });
  }
}
