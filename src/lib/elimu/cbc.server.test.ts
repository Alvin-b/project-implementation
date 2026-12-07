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
  it("limits a teacher's parent-link listing to assigned streams", async () => {
    const teacherAccess = { role: "teacher", tenant: { id: "tenant-1" }, services: new Set(["cbc"]), streams: ["Grade 1 A"] };
    const rows = [{ learner_id: "learner-1", created_at: "2026-12-01 12:00:00", acknowledged_at: null, acknowledged_term: null }];
    const all = vi.fn(async () => ({ results: rows }));
    const bind = vi.fn(() => ({ all }));
    const prepare = vi.fn((_sql: string) => ({ bind }));
    const result = await handleCbc(
      "/api/parent-links",
      "GET",
      {},
      new URLSearchParams(),
      { DB: { prepare } } as never,
      teacherAccess as never,
      "Teacher",
      helpers() as never,
    ) as any;

    expect(prepare).toHaveBeenCalledOnce();
    expect(prepare.mock.calls[0]?.[0]).toContain("JOIN learners l ON l.id = p.learner_id AND l.tenant_id = p.tenant_id");
    expect(prepare.mock.calls[0]?.[0]).toContain("AND l.stream IN (?)");
    expect(bind).toHaveBeenCalledWith("tenant-1", "Grade 1 A");
    expect(result.links).toHaveLength(1);
    expect(result.links[0].learnerId).toBe("learner-1");
  });

  it("returns no parent-link metadata to a teacher without assigned streams", async () => {
    const prepare = vi.fn(() => { throw new Error("No-class teacher must not query parent links"); });
    const result = await handleCbc(
      "/api/parent-links",
      "GET",
      {},
      new URLSearchParams(),
      { DB: { prepare } } as never,
      { role: "teacher", tenant: { id: "tenant-1" }, services: new Set(["cbc"]), streams: [] } as never,
      "Teacher",
      helpers() as never,
    );

    expect(result).toEqual({ links: [] });
    expect(prepare).not.toHaveBeenCalled();
  });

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

  it("minimizes data returned through a valid public parent link", async () => {
    const prepare = vi.fn((sql: string) => ({
      bind: vi.fn((..._params: unknown[]) => ({
        first: async () => sql.includes("parent_links")
          ? { created_at: new Date().toISOString().slice(0, 19).replace("T", " "), token_hash: "hash", tenant_id: "t1", learner_id: "l1" }
          : sql.includes("FROM learners")
            ? { id: "l1", name: "Learner", stream: "Grade 1", grade_level: "Grade 1", admission_no: "ADM-1", fee_total: 200, fee_paid: 0, attendance_pct: 90 }
            : { name: "School" },
        all: async () => sql.includes("FROM marks")
          ? { results: [{ subject_id: "math", score: 80, rubric: "ME" }] }
          : { results: [{ status: "present" }] },
      })),
    }));
    const profile = await handleParentPublic("/api/parent/view", "GET", {}, new URLSearchParams("code=ABCDEFGH12345678"), { DB: { prepare } } as never, helpers() as never) as any;
    expect(profile.learner).toEqual({ name: "Learner", gradeLevel: "Grade 1" });
    expect(profile).not.toHaveProperty("feeBalance");
    expect(profile.homework).toEqual([]);
    expect(profile).not.toHaveProperty("values");
    expect(profile.marks).toEqual([{ subjectId: "math", score: 80, rubric: "ME" }]);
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

describe("CBC authorization and payload validation", () => {
  const teacher = { role: "teacher", tenant: { id: "tenant-1" }, services: new Set(["welfare", "cbc"]), streams: ["Grade 1 A"], staff: { id: "staff-1" } };

  it("does not treat broad legacy welfare access as health or discipline access", async () => {
    const prepare = vi.fn(() => { throw new Error("Denied request must not query records"); });
    for (const module of ["health", "discipline"]) {
      const result = await handleCbc("/api/cbc", "GET", {}, new URLSearchParams(`module=${module}`), { DB: { prepare } } as never, teacher as never, "Teacher", helpers() as never);
      expect(result).toMatchObject({ status: 403, code: "SERVICE_DENIED" });
    }
    expect(prepare).not.toHaveBeenCalled();
  });

  it("rejects arbitrary module data before database writes", async () => {
    const prepare = vi.fn(() => { throw new Error("Validation must precede writes"); });
    const result = await handleCbc("/api/cbc", "POST", { module: "feeding", stream: "Grade 1 A", data: { served: 8, exfiltrate: "private" } }, new URLSearchParams(), { DB: { prepare } } as never, teacher as never, "Teacher", helpers() as never);
    expect(result).toMatchObject({ status: 400, code: "VALIDATION" });
    expect(prepare).not.toHaveBeenCalled();
  });

  it("rejects missing required competency evidence fields before database access", async () => {
    const prepare = vi.fn(() => { throw new Error("Validation must precede database access"); });
    const result = await handleCbc("/api/cbc", "POST", {
      module: "competencies", learnerId: "learner-1", title: "Group task", data: { activity: "Group task" },
    }, new URLSearchParams(), { DB: { prepare } } as never, teacher as never, "Teacher", helpers() as never);
    expect(result).toMatchObject({ status: 400, code: "VALIDATION", message: "evidence is required for competencies" });
    expect(prepare).not.toHaveBeenCalled();
  });

  it("accepts the existing competency form's ratings and evidence fields", async () => {
    const run = vi.fn(async () => ({ changes: 1 }));
    const prepare = vi.fn((sql: string) => ({
      bind: vi.fn(() => ({
        first: async () => sql.includes("FROM learners") ? { stream: "Grade 1 A" } : null,
        run,
      })),
    }));
    const result = await handleCbc("/api/cbc", "POST", {
      module: "competencies", learnerId: "learner-1", term: "Term 1", stream: "Grade 1 A", title: "Competency evidence · Group task",
      data: {
        ratings: { communication: "ME" }, values: { respect: "EE" }, comment: "Good collaboration",
        activity: "Group task", tool: "Observation schedule", evidence: "Shared ideas",
        feedback: "Use more examples", reflection: "I learned from my group", nextStep: "Try a new role",
        evidenceStatus: "draft",
      },
    }, new URLSearchParams(), { DB: { prepare } } as never,
    { role: "teacher", tenant: { id: "tenant-1" }, services: new Set(["cbc"]), streams: ["Grade 1 A"], staff: { id: "staff-1" } } as never,
    "Teacher", helpers() as never) as any;
    expect(result).toMatchObject({ ok: true, id: "cbc_generated-id" });
    expect(run).toHaveBeenCalledOnce();
  });

  it("rejects unsupported competency rating levels", async () => {
    const prepare = vi.fn(() => { throw new Error("Validation must precede database access"); });
    const result = await handleCbc("/api/cbc", "POST", {
      module: "competencies", learnerId: "learner-1", data: { ratings: { communication: "Excellent" } },
    }, new URLSearchParams(), { DB: { prepare } } as never, teacher as never, "Teacher", helpers() as never);
    expect(result).toMatchObject({ status: 400, code: "VALIDATION" });
    expect(prepare).not.toHaveBeenCalled();
  });
});
