import { beforeEach, describe, expect, it, vi } from "vitest";

const selectMock = vi.hoisted(() => vi.fn());

vi.mock("../src/db/index.ts", () => ({
  db: {
    select: () => ({
      from: () => ({
        limit: selectMock,
      }),
    }),
  },
}));

vi.mock("../src/db/schema.ts", () => ({
  users: {},
}));

import { AuthRequest, requireAuth } from "../src/middleware/auth.ts";

function makeResponse() {
  const response = {
    status: vi.fn(),
    json: vi.fn(),
  };
  response.status.mockReturnValue(response);
  return response;
}

describe("direct public workspace access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("provides the existing database user without an authentication token", async () => {
    selectMock.mockResolvedValue([{
      id: "db-user-id",
      uid: "firebase-uid",
      email: "person@example.test",
      displayName: "Person",
      role: "CFO",
      organizationId: "org-id",
      activeCompanyId: "company-id",
      preferredLanguage: "id",
    }]);
    const request = {} as AuthRequest;
    const response = makeResponse();
    const next = vi.fn();

    await requireAuth(request, response as never, next);

    expect(request.dbUser?.uid).toBe("firebase-uid");
    expect(next).toHaveBeenCalledOnce();
    expect(response.status).not.toHaveBeenCalled();
  });

  it("returns a service unavailable response when the database lookup fails", async () => {
    selectMock.mockRejectedValue(new Error("database unavailable"));
    const request = {} as AuthRequest;
    const response = makeResponse();
    const next = vi.fn();

    await requireAuth(request, response as never, next);

    expect(response.status).toHaveBeenCalledWith(503);
    expect(next).not.toHaveBeenCalled();
  });
});
