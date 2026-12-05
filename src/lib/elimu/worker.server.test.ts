import { describe, expect, it, vi } from "vitest";

import { handleApi } from "./worker.server.js";

describe("KICD import authorization", () => {
  it("rejects anonymous requests even with a tenant id and legacy secret header", async () => {
    const prepare = vi.fn(() => {
      throw new Error("Database access should not be reached");
    });
    const request = new Request("https://school.example/api/kicd/import-all", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://school.example",
        "x-kicd-import": "test-only-value",
      },
      body: JSON.stringify({ tenantId: "attacker-controlled-tenant" }),
    });

    const response = await handleApi(request, { DB: { prepare } }, null);

    expect(response.status).toBe(401);
    expect(prepare).not.toHaveBeenCalled();
  });
});
