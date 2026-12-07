import { describe, expect, it, vi } from "vitest";
import { handleIntegrationKeys, handleMobilePublic } from "./mobile.server.js";
import * as mobileApi from "./mobile.server.js";

const handleTeacherSchemeGenerate = (mobileApi as any).handleTeacherSchemeGenerate as (...args: any[]) => Promise<Response>;

const token = `etk_${"ab".repeat(32)}`;
const baseHelpers = {
  json2: (body: unknown, init: ResponseInit = {}) => Response.json(body, init),
  err: (status: number, code: string, message: string) => Response.json({ error: message, code }, { status }),
  sha256Hex: async () => "stored-hash",
  uuid: () => "uuid-1",
  ensureKicdLibrary: vi.fn(async () => {}),
  schemeToJson: (row: any) => ({ id: row.id, week: row.week, lesson: row.lesson }),
  saveSchemeBulk: vi.fn(),
};

function request(path: string, method = "GET", body?: unknown, authorization = `Bearer ${token}`) {
  const init: RequestInit = {
    method,
    headers: { Authorization: authorization, "Content-Type": "application/json" },
  };
  if (body !== undefined) init.body = JSON.stringify(body);
  return new Request(`https://school.example${path}`, init);
}

function designsDb() {
  const designs = [
    { id: "geometry", grade: "Grade 1", subject_id: "math_p", strand: "Geometry", sub_strand: "Lines", outcomes: '["draw lines"]', experiences: '["draw lines"]', inquiry: '[]', resources: '[]', assessment: '[]', suggested_lessons: 2 },
    { id: "numbers", grade: "Grade 1", subject_id: "math_p", strand: "Numbers", sub_strand: "Whole Numbers", outcomes: '["count"]', experiences: '["count objects"]', inquiry: '[]', resources: '[]', assessment: '[]', suggested_lessons: 2 },
    { id: "measurement", grade: "Grade 1", subject_id: "math_p", strand: "Measurement", sub_strand: "Mass", outcomes: '["compare mass"]', experiences: '["lift objects"]', inquiry: '[]', resources: '[]', assessment: '[]', suggested_lessons: 2 },
  ];
  const calls: Array<{ sql: string; params: unknown[] }> = [];
  const schemeRows: any[] = [];
  const DB = {
    prepare(sql: string) {
      return {
        bind(...params: unknown[]) {
          calls.push({ sql, params });
          return {
            async first() {
              if (sql.includes("FROM mobile_api_keys")) return { id: "key-1", tenant_id: "tenant-1", school_name: "Test School" };
              return null;
            },
            async all() {
              if (sql.includes("FROM kicd_designs")) return { results: designs };
              if (sql.includes("FROM kicd_curriculum_items")) return { results: [
                { strand: "Geometry", sub_strand: "Lines", position: 36 },
                { strand: "Numbers", sub_strand: "Whole Numbers", position: 14 },
                { strand: "Measurement", sub_strand: "Mass", position: 26 },
              ] };
              if (sql.includes("FROM scheme_rows")) return { results: schemeRows };
              return { results: [] };
            },
            async run() { return { success: true }; },
          };
        },
      };
    },
  };
  return { DB, calls, schemeRows };
}

describe("mobile scheme API", () => {
  it("rejects a missing or malformed school key before reading school data", async () => {
    const DB = { prepare: vi.fn() };
    const response = await handleMobilePublic(
      request("/api/public/v1/curriculum?grade=Grade%201&subject=math_p", "GET", undefined, "Bearer wrong"),
      "/api/public/v1/curriculum", "GET", {}, new URLSearchParams("grade=Grade 1&subject=math_p"),
      { DB }, baseHelpers,
    );
    expect(response?.status).toBe(401);
    expect(DB.prepare).not.toHaveBeenCalled();
  });

  it("generates in curriculum order and fits all five free lessons", async () => {
    const { DB } = designsDb();
    const body = {
      stream: "Grade 1 Alpha", subjectId: "math_p", term: "Term 1 2027", save: false, fitToTerm: true,
      calendar: { startWeek: 1, endWeek: 1, firstLesson: 1, lastLesson: 5, lessonsPerWeek: 5, breakWeeks: [] },
      selections: [],
    };
    const response = await handleMobilePublic(request("/api/public/v1/schemes/generate", "POST", body), "/api/public/v1/schemes/generate", "POST", body, new URLSearchParams(), { DB }, baseHelpers);
    expect(response?.status).toBe(200);
    const result = await response!.json();
    expect(result.generatedLessons).toBe(5);
    expect(result.saved).toBe(false);
    expect([...new Set(result.rows.map((row: any) => row.strand))]).toEqual(["Numbers", "Measurement", "Geometry"]);
    expect(result.rows.every((row: any) => row.week === 1)).toBe(true);
    expect(baseHelpers.saveSchemeBulk).not.toHaveBeenCalled();
  });

  it("skips break weeks and treats a retried saved generation as a successful no-op", async () => {
    const { DB, schemeRows } = designsDb();
    const saveSchemeBulk = vi.fn(async (_env, _access, _user, body: any) => {
      schemeRows.push(...body.rows.map((row: any) => ({ ...row, sub_strand: row.subStrand, outcomes: row.outcomes, experiences: row.experiences, inquiry: row.inquiry })));
      return Response.json({ created: body.rows.length, skipped: 0, repaired: 0, ids: body.rows.map((_: any, index: number) => `server-${index}`) }, { status: 201 });
    });
    const helpers = { ...baseHelpers, saveSchemeBulk };
    const body = {
      stream: "Grade 1 A", subjectId: "math_p", term: "Term 1 2027", save: true, fitToTerm: false,
      calendar: { startWeek: 1, endWeek: 3, firstLesson: 1, lastLesson: 2, lessonsPerWeek: 2, breakWeeks: [2] },
      selections: [{ strand: "Numbers", subStrand: "Whole Numbers", lessons: 4 }],
    };
    const access = { role: "teacher", tenant: { id: "tenant-1" }, streams: ["Grade 1 A"] };
    const generated = await handleTeacherSchemeGenerate(body, { DB }, access as any, { name: "Teacher" }, helpers as any);
    expect(generated.status).toBe(201);
    expect(saveSchemeBulk.mock.calls[0]?.[3].rows.map((row: any) => row.week)).toEqual([1, 1, 3, 3]);

    const retry = await handleTeacherSchemeGenerate(body, { DB }, access as any, { name: "Teacher" }, helpers as any);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ saved: true, created: 0, skipped: 1, repaired: 0, alreadyPresent: true });
    expect(saveSchemeBulk).toHaveBeenCalledTimes(1);
  });

  it("scopes saved-scheme reads to the key owner's school", async () => {
    const { DB, calls } = designsDb();
    const query = new URLSearchParams({ stream: "Grade 1 Alpha", subjectId: "math_p", term: "Term 1 2027" });
    const response = await handleMobilePublic(request(`/api/public/v1/schemes?${query}`), "/api/public/v1/schemes", "GET", {}, query, { DB }, baseHelpers);
    expect(response?.status).toBe(200);
    const schemeCall = calls.find((call) => call.sql.includes("FROM scheme_rows"));
    expect(schemeCall?.params[0]).toBe("tenant-1");
  });
});

describe("school API key management", () => {
  it("returns the raw key once but stores only its hash", async () => {
    const run = vi.fn(async () => ({ success: true }));
    const bind = vi.fn((..._params: unknown[]) => ({ run }));
    const prepare = vi.fn(() => ({ bind }));
    const response = await handleIntegrationKeys("/api/integrations/keys", "POST", { name: "Android app" }, { DB: { prepare } }, { role: "admin", tenant: { id: "tenant-1" } }, baseHelpers);
    expect(response?.status).toBe(201);
    const result = await response!.json();
    expect(result.key).toMatch(/^etk_[a-f0-9]{64}$/);
    expect(bind.mock.calls[0]).toEqual(["key_uuid-1", "tenant-1", "Android app", result.key.slice(0, 12), "stored-hash"]);
    expect(bind.mock.calls[0]?.[4]).not.toBe(result.key);
  });

  it("blocks teachers from issuing keys", async () => {
    const response = await handleIntegrationKeys("/api/integrations/keys", "POST", { name: "Android" }, { DB: {} }, { role: "teacher", tenant: { id: "tenant-1" } }, baseHelpers);
    expect(response?.status).toBe(403);
  });
});
