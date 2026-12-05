import { describe, expect, it, vi } from "vitest";

import { handleCbc, handleParentPublic, parentLinkExpiresAt } from "./cbc.server.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function helpers() {
  return {
    json2: (body: unknown) => body,
    err: (status: number, code: string, message: string) => ({ status, code, message }),
    sha256Hex: async () => "hashed-code",
    uuid: () => "generated-id",
    assertLearnersInScope: vi.fn(async () => null),
    toCsv: vi.fn(),
  };
}

describe("parent-link access", () => {
  it("sets parent links to expire after 180 days and rejects invalid timestamps", () => {
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    expect(parentLinkExpiresAt(createdAt.toISOString())?.getTime()).toBe(
      createdAt.getTime() + 180 * DAY_MS,
    );
    expect(parentLinkExpiresAt("not-a-date")).toBeNull();
  });

  it("rejects an expired bearer link before reading learner data", async () => {
    const oldCreatedAt = new Date(Date.now() - 181 * DAY_MS)
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
    const first = vi
      .fn()
      .mockResolvedValue({ created_at: oldCreatedAt, token_hash: "hashed-code" });
    const env = {
      DB: {
        prepare: vi.fn(() => ({
          bind: vi.fn(() => ({ first })),
        })),
      },
    };
    const result = await handleParentPublic(
      "/api/parent/view",
      "GET",
      {},
      new URLSearchParams("code=ABCDEFGH12345678"),
      env as never,
      helpers() as never,
    );

    expect(result).toMatchObject({ status: 404, code: "NOT_FOUND" });
    expect(first).toHaveBeenCalledOnce();
    expect(env.DB.prepare).toHaveBeenCalledOnce();
  });

  it("revokes a parent link only inside the authenticated tenant and learner scope", async () => {
    const run = vi.fn().mockResolvedValue({ changes: 1 });
    const bind = vi.fn(() => ({ run }));
    const prepare = vi.fn(() => ({ bind }));
    const env = { DB: { prepare } };
    const access = { role: "admin", tenant: { id: "tenant-1" }, services: new Set(["cbc"]) };
    const h = helpers();

    const result = await handleCbc(
      "/api/parent-links",
      "DELETE",
      { learnerId: "learner-1" },
      new URLSearchParams(),
      env as never,
      access as never,
      "Admin",
      h as never,
    );

    expect(result).toEqual({ ok: true });
    expect(prepare).toHaveBeenCalledWith(
      "DELETE FROM parent_links WHERE tenant_id = ? AND learner_id = ?",
    );
    expect(bind).toHaveBeenCalledWith("tenant-1", "learner-1");
    expect(run).toHaveBeenCalledOnce();
  });
});
