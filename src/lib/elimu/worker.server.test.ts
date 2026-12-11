import { readFileSync } from "node:fs";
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

const textEncoder = new TextEncoder();
const toHex = (bytes: Uint8Array) => [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
const fromHex = (hex: string) => Uint8Array.from(hex.match(/.{2}/g) || [], (value) => Number.parseInt(value, 16));

async function passwordHash(password: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", textEncoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fromHex(salt), iterations: 60_000, hash: "SHA-256" },
    key,
    256,
  );
  return toHex(new Uint8Array(bits));
}

class MemoryDb {
  tenants: any[] = [];
  admins: any[] = [];
  adminSessions: any[] = [];
  staff: any[] = [];
  classes: any[] = [];
  services: any[] = [];
  staffSessions: any[] = [];
  invitations: any[] = [];
  learners: any[] = [];
  attendance: any[] = [];
  observations: any[] = [];
  lesson_plans: any[] = [];
  record_of_work: any[] = [];
  cbc_records: any[] = [];
  schemeRows: any[] = [];
  kicdDesigns: any[] = [];

  prepare(sql: string) {
    const db = this;
    const statement: any = {
      sql,
      params: [] as any[],
      bind(...params: any[]) { this.params = params; return this; },
      first() { return db.first(this.sql, this.params); },
      all() { return db.all(this.sql, this.params); },
      run() { return db.run(this.sql, this.params); },
    };
    return statement;
  }

  async batch(statements: any[]) {
    const results = [];
    for (const statement of statements) results.push(await this.run(statement.sql, statement.params));
    return results;
  }

  async first(sql: string, params: any[]) {
    if (sql.includes("SELECT id FROM tenants WHERE school_code = ?")) {
      const row = this.tenants.find((tenant) => tenant.school_code === params[0]);
      return row ? { id: row.id } : null;
    }
    if (sql.includes("SELECT * FROM tenants WHERE owner_sub = ?")) {
      return this.tenants.find((tenant) => tenant.owner_sub === params[0]) || null;
    }
    if (sql.includes("SELECT * FROM tenants WHERE id = ?")) {
      return this.tenants.find((tenant) => tenant.id === params[0]) || null;
    }
    if (sql.includes("FROM staff_sessions x JOIN staff s ON s.id = x.staff_id")) {
      const session = this.staffSessions.find((item) => item.token_hash === params[0]);
      const staff = session && this.staff.find((item) => item.id === session.staff_id);
      return session && staff ? { ...staff, expires_at: session.expires_at } : null;
    }
    if (sql.includes("SELECT learner_id, day, note FROM observations WHERE id = ? AND tenant_id = ?")) {
      return this.observations.find((item) => item.id === params[0] && item.tenant_id === params[1]) || null;
    }
    if (sql.includes("SELECT name, stream FROM learners WHERE id = ? AND tenant_id = ?")) {
      return this.learners.find((item) => item.id === params[0] && item.tenant_id === params[1]) || null;
    }
    if (sql.includes("SELECT * FROM scheme_rows WHERE id = ? AND tenant_id = ?")) {
      return this.schemeRows.find((item) => item.id === params[0] && item.tenant_id === params[1]) || null;
    }
    if (sql.includes("SELECT id FROM lesson_plans WHERE tenant_id = ? AND scheme_id = ?")) {
      return this.lesson_plans.find((item) => item.tenant_id === params[0] && item.scheme_id === params[1]) || null;
    }
    if (sql.includes("SELECT id FROM record_of_work WHERE tenant_id = ? AND scheme_id = ?")) {
      return this.record_of_work.find((item) => item.tenant_id === params[0] && item.scheme_id === params[1]) || null;
    }
    if (sql.includes("SELECT COUNT(*) AS n FROM kicd_designs")) return { n: 2000 };
    const syncedTable = sql.match(/FROM (lesson_plans|record_of_work|cbc_records) WHERE id = \? AND tenant_id = \?/);
    const syncedTableName = syncedTable?.[1];
    if (syncedTableName) return (this as any)[syncedTableName].find((item: any) => item.id === params[0] && item.tenant_id === params[1]) || null;
    if (sql.includes("SELECT id FROM staff WHERE tenant_id = ? AND username = ?")) {
      const row = this.staff.find((item) => item.tenant_id === params[0] && item.username === params[1]);
      return row ? { id: row.id } : null;
    }
    if (sql.includes("SELECT * FROM staff WHERE tenant_id = ? AND username = ? AND active = 1")) {
      return this.staff.find((item) => item.tenant_id === params[0] && item.username === params[1] && item.active === 1) || null;
    }
    if (sql.includes("WITH claimed AS")) {
      const [redeemedAt, tokenHash, now, id, hash, salt, sessionHash, expiresAt] = params;
      const invite = this.invitations.find((item) => item.token_hash === tokenHash && !item.redeemed_at && !item.revoked_at && item.expires_at > now);
      if (!invite) return null;
      if (this.staff.some((item) => item.tenant_id === invite.tenant_id && item.username === invite.username)) {
        throw new Error("UNIQUE violation");
      }
      invite.redeemed_at = redeemedAt;
      const staff = {
        id, tenant_id: invite.tenant_id, name: invite.name, username: invite.username,
        password_hash: hash, salt, must_change_login: 0, active: 1,
      };
      this.staff.push(staff);
      JSON.parse(invite.classes_json).forEach((stream: string) => this.classes.push({ staff_id: id, tenant_id: invite.tenant_id, stream }));
      JSON.parse(invite.services_json).forEach((service: string) => this.services.push({ staff_id: id, tenant_id: invite.tenant_id, service }));
      this.staffSessions.push({ token_hash: sessionHash, staff_id: id, expires_at: expiresAt });
      return { id, tenant_id: invite.tenant_id, name: invite.name, username: invite.username };
    }
    return null;
  }

  async all(sql: string, params: any[]) {
    if (sql.includes("SELECT stream FROM staff_classes")) {
      return { results: this.classes.filter((item) => item.staff_id === params[0]).map(({ stream }) => ({ stream })) };
    }
    if (sql.includes("SELECT service FROM staff_services")) {
      return { results: this.services.filter((item) => item.staff_id === params[0]).map(({ service }) => ({ service })) };
    }
    if (sql.includes("FROM kicd_designs")) return { results: this.kicdDesigns };
    if (sql.includes("FROM scheme_rows")) return { results: this.schemeRows };
    if (sql.includes("FROM lesson_plans WHERE tenant_id = ?")) {
      let rows = this.lesson_plans.filter((item) => item.tenant_id === params[0]);
      const scopePlaceholderSql = sql.match(/stream IN \(([^)]*)\)/)?.[1] || "";
      const scopedStreams = (scopePlaceholderSql.match(/\?/g) || []).length;
      let bindIndex = 1;
      if (scopedStreams) {
        const allowedStreams = new Set(params.slice(bindIndex, bindIndex + scopedStreams));
        bindIndex += scopedStreams;
        rows = rows.filter((item) => allowedStreams.has(item.stream));
      }
      if (sql.includes("AND 1 = 0")) rows = [];
      if (sql.includes("AND stream = ?")) {
        const requestedStream = params[bindIndex++];
        rows = rows.filter((item) => item.stream === requestedStream);
      }
      if (sql.includes("AND subject_id = ?")) {
        const subjectId = params[bindIndex];
        rows = rows.filter((item) => item.subject_id === subjectId);
      }
      return { results: rows };
    }
    if (sql.includes("SELECT id FROM learners WHERE tenant_id = ? AND id IN (")) {
      const idInClause = sql.match(/id IN \(([^)]*)\)/)?.[1] || "";
      const idCount = (idInClause.match(/\?/g) || []).length;
      const ids = new Set(params.slice(1, 1 + idCount));
      const streams = new Set(params.slice(1 + idCount));
      return { results: this.learners.filter((item) => item.tenant_id === params[0] && ids.has(item.id) && streams.has(item.stream)).map(({ id }) => ({ id })) };
    }
    if (sql.includes("SELECT id, stream, staff_id FROM record_of_work WHERE tenant_id = ? AND id IN (")) {
      const idInClause = sql.match(/id IN \(([^)]*)\)/)?.[1] || "";
      const idCount = (idInClause.match(/\?/g) || []).length;
      const ids = new Set(params.slice(1, 1 + idCount));
      return { results: this.record_of_work.filter((item) => item.tenant_id === params[0] && ids.has(item.id)).map(({ id, stream, staff_id }) => ({ id, stream, staff_id })) };
    }
    return { results: [] };
  }

  async run(sql: string, params: any[]) {
    if (sql.startsWith("INSERT INTO tenants")) {
      if (sql.includes("VALUES (?, ?, ?, ?, 'trial')")) {
        const [id, name, school_code, owner_sub] = params;
        this.tenants.push({ id, name, school_code, owner_sub, plan: "trial" });
      } else {
        const [id, name, school_code, owner_sub, plan] = params;
        this.tenants.push({ id, name, school_code, owner_sub, plan });
      }
    } else if (sql.startsWith("INSERT INTO admin_accounts")) {
      const [id, tenant_id, name, email, password_hash, salt] = params;
      this.admins.push({ id, tenant_id, name, email, password_hash, salt, active: 1 });
    } else if (sql.startsWith("INSERT INTO admin_account_sessions")) {
      const [token_hash, admin_id, expires_at] = params;
      this.adminSessions.push({ token_hash, admin_id, expires_at });
    } else if (sql.startsWith("INSERT INTO staff_sessions")) {
      const [token_hash, staff_id, expires_at] = params;
      this.staffSessions.push({ token_hash, staff_id, expires_at });
    } else if (sql.startsWith("DELETE FROM staff_sessions WHERE expires_at")) {
      this.staffSessions = this.staffSessions.filter((item) => item.expires_at > params[0]);
    } else if (sql.startsWith("DELETE FROM admin_account_sessions WHERE expires_at")) {
      this.adminSessions = this.adminSessions.filter((item) => item.expires_at > params[0]);
    } else if (sql.startsWith("UPDATE staff_invites SET revoked_at")) {
      const [revokedAt, tenantId, username] = params;
      this.invitations.filter((item) => item.tenant_id === tenantId && item.username === username && !item.redeemed_at && !item.revoked_at)
        .forEach((item) => { item.revoked_at = revokedAt; });
    } else if (sql.startsWith("INSERT INTO staff_invites")) {
      const [id, tenant_id, name, username, classes_json, services_json, token_hash, expires_at, created_by] = params;
      this.invitations.push({ id, tenant_id, name, username, classes_json, services_json, token_hash, expires_at, created_by, redeemed_at: null, revoked_at: null });
    } else if (sql.startsWith("INSERT INTO observations")) {
      const [id, tenant_id, learner_id, day, note, author] = params;
      if (this.observations.some((item) => item.id === id)) {
        if (sql.includes("ON CONFLICT(id) DO NOTHING")) return { success: true, results: [], meta: { changes: 0 } };
        throw new Error("UNIQUE violation");
      }
      this.observations.push({ id, tenant_id, learner_id, day, note, author });
    } else if (sql.startsWith("INSERT INTO attendance")) {
      const [tenant_id, learner_id, day, status] = params;
      const existing = this.attendance.find((item) => item.tenant_id === tenant_id && item.learner_id === learner_id && item.day === day);
      if (existing) existing.status = status;
      else this.attendance.push({ tenant_id, learner_id, day, status });
    } else if (sql.startsWith("UPDATE record_of_work SET review_status")) {
      const [review_status, reviewed_by, reviewed_at, review_comment, id, tenant_id] = params;
      const record = this.record_of_work.find((item) => item.id === id && item.tenant_id === tenant_id);
      if (record) Object.assign(record, { review_status, reviewed_by, reviewed_at, review_comment });
    } else if (sql.startsWith("INSERT INTO scheme_rows")) {
      const columns = sql.match(/\(([^)]+)\)\s*VALUES/)?.[1]?.split(/,\s*/) || [];
      const row = Object.fromEntries(columns.map((column, index) => [column, params[index]]));
      if (!this.schemeRows.some((item) => item.id === row["id"])) this.schemeRows.push(row);
    } else {
      const synced = sql.match(/^INSERT INTO (lesson_plans|record_of_work|cbc_records) \(([^)]+)\) VALUES /);
      const syncedTableName = synced?.[1];
      const syncedColumns = synced?.[2];
      if (syncedTableName && syncedColumns) {
        const table = (this as any)[syncedTableName] as any[];
        const columns = syncedColumns.split(", ");
        const row = Object.fromEntries(columns.map((column, index) => [column, params[index]]));
        if (!table.some((item) => item.id === row["id"])) table.push(row);
      }
    }
    return { success: true, results: [], meta: { changes: 1 } };
  }
}

function post(path: string, body: unknown) {
  return new Request(`https://school.example${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("multi-school staff authentication", () => {
  it("creates the owner's named school workspace and returns its school code", async () => {
    const DB = new MemoryDb();
    const response = await handleApi(post("/api/auth/admin-register", {
      name: "Leem Owner", schoolName: "Green Valley Academy", email: "owner@greenvalley.example", password: "a-long-owner-password",
    }), { DB }, null);

    expect(response.status).toBe(200);
    const session = await response.json();
    expect(DB.tenants[0].name).toBe("Green Valley Academy");
    expect(session.tenant.name).toBe("Green Valley Academy");
    expect(session.tenant.schoolCode).toMatch(/^ET-[A-F0-9]{16}$/);
  });

  it("scopes identical usernames to the selected school and blocks cross-school credentials", async () => {
    const DB = new MemoryDb();
    DB.tenants.push(
      { id: "tenant-a", name: "School A", school_code: "ET-SCHOOL-A", owner_sub: "owner-a", plan: "trial" },
      { id: "tenant-b", name: "School B", school_code: "ET-SCHOOL-B", owner_sub: "owner-b", plan: "trial" },
    );
    const salt = "01".repeat(16);
    DB.staff.push(
      { id: "staff-a", tenant_id: "tenant-a", name: "Teacher A", username: "teacher", password_hash: await passwordHash("school-a-password", salt), salt, active: 1, must_change_login: 0 },
      { id: "staff-b", tenant_id: "tenant-b", name: "Teacher B", username: "teacher", password_hash: await passwordHash("school-b-password", salt), salt, active: 1, must_change_login: 0 },
    );
    DB.classes.push({ staff_id: "staff-a", tenant_id: "tenant-a", stream: "Grade 1 A" }, { staff_id: "staff-b", tenant_id: "tenant-b", stream: "Grade 2 B" });
    DB.services.push({ staff_id: "staff-a", tenant_id: "tenant-a", service: "dashboard" }, { staff_id: "staff-b", tenant_id: "tenant-b", service: "marks" });

    const loginA = await handleApi(post("/api/auth/login", { schoolCode: "et-school-a", username: "teacher", password: "school-a-password" }), { DB }, null);
    const loginB = await handleApi(post("/api/auth/login", { schoolCode: "ET-SCHOOL-B", username: "teacher", password: "school-b-password" }), { DB }, null);
    const crossTenant = await handleApi(post("/api/auth/login", { schoolCode: "ET-SCHOOL-A", username: "teacher", password: "school-b-password" }), { DB }, null);

    expect(loginA.status).toBe(200);
    expect((await loginA.json()).staff.id).toBe("staff-a");
    expect(loginB.status).toBe(200);
    expect((await loginB.json()).staff.id).toBe("staff-b");
    expect(crossTenant.status).toBe(401);
    expect(await crossTenant.json()).toMatchObject({ code: "BAD_CREDENTIALS" });
  });

  it("issues hashed, expiring invitations; redemption activates the teacher once", async () => {
    const DB = new MemoryDb();
    DB.tenants.push({ id: "tenant-a", name: "School A", school_code: "ET-SCHOOL-A", owner_sub: "admin:owner-a", plan: "trial" });
    const adminUser = { sub: "admin:owner-a", name: "Owner", email: "owner@example.test" };
    const create = await handleApi(post("/api/staff/invites", {
      name: "Teacher One", username: "teacher.one", classes: ["Grade 1 A"], services: ["dashboard", "attendance"],
    }), { DB }, adminUser);
    expect(create.status).toBe(201);
    const { invitation } = await create.json();
    expect(invitation.code).toMatch(/^[0-9a-f]{64}$/);
    expect(DB.invitations[0].token_hash).not.toBe(invitation.code);
    expect(DB.staff).toHaveLength(0);

    const accepted = await handleApi(post("/api/auth/accept-invite", { inviteCode: invitation.code, password: "teacher-chosen-password" }), { DB }, null);
    expect(accepted.status).toBe(201);
    const teacherSession = await accepted.json();
    expect(teacherSession.role).toBe("teacher");
    expect(teacherSession.staff.username).toBe("teacher.one");
    expect(teacherSession.staff.mustChangeLogin).toBe(false);
    expect(DB.staff).toHaveLength(1);
    expect(DB.staff[0].active).toBe(1);
    expect(DB.staff[0].password_hash).not.toBe("teacher-chosen-password");
    expect(DB.classes).toContainEqual({ staff_id: DB.staff[0].id, tenant_id: "tenant-a", stream: "Grade 1 A" });

    const reused = await handleApi(post("/api/auth/accept-invite", { inviteCode: invitation.code, password: "teacher-chosen-password" }), { DB }, null);
    expect(reused.status).toBe(400);
    expect(DB.staff).toHaveLength(1);

    const expiredCreate = await handleApi(post("/api/staff/invites", {
      name: "Teacher Two", username: "teacher.two", classes: ["Grade 1 B"], services: ["dashboard"],
    }), { DB }, adminUser);
    const expiredInvitation = (await expiredCreate.json()).invitation;
    const storedExpired = DB.invitations.find((item) => item.username === "teacher.two");
    storedExpired.expires_at = "2000-01-01T00:00:00.000Z";
    const expired = await handleApi(post("/api/auth/accept-invite", { inviteCode: expiredInvitation.code, password: "another-good-password" }), { DB }, null);
    expect(expired.status).toBe(400);
    expect(DB.staff).toHaveLength(1);
  });

  it("migrates existing tenant codes and replaces global username uniqueness", () => {
    const migration = readFileSync("drizzle/migrations/0003_school_scoped_staff_auth.sql", "utf8");
    expect(migration).toContain("md5(id)");
    expect(migration).toContain("DROP INDEX IF EXISTS public.idx_staff_username");
    expect(migration).toContain("ON public.staff (tenant_id, username)");
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS public.staff_invites");
    expect(migration).toContain("token_hash TEXT NOT NULL UNIQUE");
    expect(migration).toContain("DEFAULT to_char(now() AT TIME ZONE 'utc'");
    const journal = JSON.parse(readFileSync("drizzle/migrations/meta/_journal.json", "utf8"));
    expect(journal.entries[3]).toMatchObject({ idx: 3, tag: "0003_school_scoped_staff_auth" });
  });
});

describe("observation sync retries", () => {
  it("reuses a stable ID without duplication and rejects conflicts or out-of-scope learners", async () => {
    const DB = new MemoryDb();
    DB.tenants.push({ id: "tenant-a", name: "School A", school_code: "ET-A", plan: "trial" });
    DB.staff.push({ id: "staff-a", tenant_id: "tenant-a", name: "Teacher A", username: "teacher", active: 1, must_change_login: 0 });
    DB.classes.push({ staff_id: "staff-a", stream: "Grade 1 A" });
    DB.services.push({ staff_id: "staff-a", service: "observations" });
    DB.learners.push(
      { id: "learner-a", tenant_id: "tenant-a", stream: "Grade 1 A" },
      { id: "learner-b", tenant_id: "tenant-a", stream: "Grade 2 B" },
    );
    const token = "observation-retry-test-token";
    const tokenHash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", textEncoder.encode(token))));
    DB.staffSessions.push({ token_hash: tokenHash, staff_id: "staff-a", expires_at: new Date(Date.now() + 60_000).toISOString() });
    const sendItems = (items: unknown[]) => handleApi(new Request("https://school.example/api/observations/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ items }),
    }), { DB }, null);
    const send = (item: unknown) => sendItems([item]);

    const record = { id: "mob_retryObs123", learnerId: "learner-a", day: "2026-12-06", note: "Reading fluency improved" };
    const first = await send(record);
    const retry = await send(record);
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ saved: 1, syncedCount: 1, syncedIds: [record.id] });
    expect(retry.status).toBe(200);
    expect(DB.observations).toHaveLength(1);
    const duplicateBatch = await sendItems([record, record]);
    expect(duplicateBatch.status).toBe(200);
    expect(DB.observations).toHaveLength(1);

    const conflict = await send({ ...record, note: "Different content" });
    expect(conflict.status).toBe(409);
    const outOfScope = await send({ ...record, id: "mob_retryObs456", learnerId: "learner-b" });
    expect(outOfScope.status).toBe(403);
    expect(DB.observations).toHaveLength(1);
  });
});

describe("session-authenticated scheme generation", () => {
  it("requires a teacher schemes grant before inspecting or generating curriculum", async () => {
    const DB = new MemoryDb();
    DB.tenants.push({ id: "tenant-a", name: "School A", school_code: "ET-A", plan: "trial" });
    DB.staff.push({ id: "staff-a", tenant_id: "tenant-a", name: "Teacher A", username: "teacher", active: 1, must_change_login: 0 });
    DB.classes.push({ staff_id: "staff-a", stream: "Grade 1 A" });
    DB.services.push({ staff_id: "staff-a", service: "observations" });
    const token = "scheme-grant-test-token";
    const tokenHash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", textEncoder.encode(token))));
    DB.staffSessions.push({ token_hash: tokenHash, staff_id: "staff-a", expires_at: new Date(Date.now() + 60_000).toISOString() });
    const response = await handleApi(new Request("https://school.example/api/schemes/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ stream: "Grade 1 A", subjectId: "math_p", term: "Term 1", selections: [] }),
    }), { DB }, null);
    expect(response.status).toBe(403);
    expect((await response.json()).code).toBe("SERVICE_DENIED");
  });
});

describe("learner management authorization", () => {
  it("allows roster reads with a roster grant but denies learner creation without the learners grant", async () => {
    const DB = new MemoryDb();
    DB.tenants.push({ id: "tenant-a", name: "School A", school_code: "ET-A", plan: "trial" });
    DB.staff.push({ id: "staff-a", tenant_id: "tenant-a", name: "Teacher A", username: "teacher", active: 1, must_change_login: 0 });
    DB.classes.push({ staff_id: "staff-a", stream: "Grade 1 A" });
    DB.services.push({ staff_id: "staff-a", service: "marks" });
    const token = "learner-grant-test-token";
    const tokenHash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", textEncoder.encode(token))));
    DB.staffSessions.push({ token_hash: tokenHash, staff_id: "staff-a", expires_at: new Date(Date.now() + 60_000).toISOString() });
    const request = (method: "GET" | "POST") => new Request("https://school.example/api/learners", {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
      },
      ...(method === "POST" ? { body: JSON.stringify({ name: "Learner One", admissionNo: "A-1", stream: "Grade 1 A" }) } : {}),
    });

    const roster = await handleApi(request("GET"), { DB }, null);
    const create = await handleApi(request("POST"), { DB }, null);

    expect(roster.status).toBe(200);
    expect(create.status).toBe(403);
    expect(await create.json()).toMatchObject({ code: "SERVICE_DENIED" });
    expect(DB.learners).toHaveLength(0);
  });
});


describe("offline batch sync endpoints", () => {
  async function teacherDb(services: string[]) {
    const DB = new MemoryDb();
    DB.tenants.push({ id: "tenant-a", name: "School A", school_code: "ET-A", plan: "trial" });
    DB.staff.push({ id: "staff-a", tenant_id: "tenant-a", name: "Teacher A", username: "teacher", active: 1, must_change_login: 0 });
    DB.classes.push({ staff_id: "staff-a", stream: "Grade 1 A" });
    services.forEach((service) => DB.services.push({ staff_id: "staff-a", service }));
    DB.learners.push({ id: "learner-a", tenant_id: "tenant-a", name: "Learner A", stream: "Grade 1 A" });
    const token = `sync-test-${services.join("-")}`;
    const tokenHash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", textEncoder.encode(token))));
    DB.staffSessions.push({ token_hash: tokenHash, staff_id: "staff-a", expires_at: new Date(Date.now() + 60_000).toISOString() });
    const send = (path: string, items: unknown[]) => handleApi(new Request(`https://school.example${path}`, {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ items }),
    }), { DB }, null);
    return { DB, send };
  }

  it("acknowledges repeated lesson plans and resolves their local references in records of work", async () => {
    const { DB, send } = await teacherDb(["lesson_plans", "recordwork"]);
    const plan = { id: "plan_offline_1234", stream: "Grade 1 A", subject: "math_p", date: "2026-12-06", development: "Count objects" };
    const first = await send("/api/lesson-plans/sync", [plan]);
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ saved: 1, syncedIds: [plan.id] });
    expect((await send("/api/lesson-plans/sync", [plan])).status).toBe(200);
    expect(DB.lesson_plans).toHaveLength(1);

    const record = { id: "record_offline_1234", stream: "Grade 1 A", subject: "math_p", date: "2026-12-06", topic: "Whole numbers", work: "Count objects", lessonPlanId: plan.id };
    const saved = await send("/api/records-of-work/sync", [record]);
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ saved: 1, syncedIds: [record.id] });
    expect(DB.record_of_work[0].lesson_plan_id).toBe(`lp_sync_${plan.id}`);
    expect((await send("/api/records-of-work/sync", [{ ...record, work: "Different data" }])).status).toBe(409);
    expect(DB.record_of_work).toHaveLength(1);
  });

  it("persists evidence metadata idempotently and acknowledges the original client ID", async () => {
    const { DB, send } = await teacherDb(["cbc"]);
    const evidence = { id: "evidence_offline_1234", stream: "Grade 1 A", learnerId: "learner-a", learningArea: "Mathematics", activity: "Number work", evidence: "Identified quantities", date: "2026-12-06" };
    const first = await send("/api/evidence/sync", [evidence]);
    expect(first.status).toBe(200);
    expect(await first.json()).toMatchObject({ saved: 1, syncedCount: 1, syncedIds: [evidence.id] });
    expect((await send("/api/evidence/sync", [evidence])).status).toBe(200);
    expect(DB.cbc_records).toHaveLength(1);
  });
});

describe("private KICD endpoint contract", () => {
  it("returns numerically ordered designs with suggested lessons, outcomes, and experiences", async () => {
    const DB = new MemoryDb();
    DB.tenants.push({ id: "tenant-a", name: "School A", school_code: "ET-A", plan: "trial" });
    DB.staff.push({ id: "staff-a", tenant_id: "tenant-a", name: "Teacher A", username: "teacher", active: 1, must_change_login: 0 });
    DB.services.push({ staff_id: "staff-a", service: "kicd" });
    DB.kicdDesigns.push(
      { id: "geometry", tenant_id: "tenant-a", category: "regular", level: "Lower Primary", grade: "Grade 1", subject_id: "math_p", strand: "Geometry", sub_strand: "Lines", suggested_lessons: 3, outcomes: '["draw lines"]', experiences: '["draw lines"]', status: "active" },
      { id: "measurement", tenant_id: "tenant-a", category: "regular", level: "Lower Primary", grade: "Grade 1", subject_id: "math_p", strand: "Measurement", sub_strand: "Mass", suggested_lessons: 2, outcomes: '["compare mass"]', experiences: '["lift objects"]', status: "active" },
      { id: "numbers", tenant_id: "tenant-a", category: "regular", level: "Lower Primary", grade: "Grade 1", subject_id: "math_p", strand: "Numbers", sub_strand: "Whole Numbers", suggested_lessons: 4, outcomes: '["count"]', experiences: '["count objects"]', status: "active" },
    );
    const token = "kicd-order-test-token";
    const tokenHash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", textEncoder.encode(token))));
    DB.staffSessions.push({ token_hash: tokenHash, staff_id: "staff-a", expires_at: new Date(Date.now() + 60_000).toISOString() });
    const response = await handleApi(new Request("https://school.example/api/kicd?grade=Grade%201&subject=math_p", {
      headers: { Authorization: `Bearer ${token}` },
    }), { DB }, null);
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.designs.map((design: any) => design.strand)).toEqual(["Numbers", "Measurement", "Geometry"]);
    expect(result.designs[0]).toMatchObject({ suggestedLessons: 4, outcomes: ["count"], experiences: ["count objects"] });
  });
});


describe("authenticated scheme generation route smoke test", () => {
  it("generates and persists selected curriculum rows while enforcing assigned streams", async () => {
    const DB = new MemoryDb();
    DB.tenants.push({ id: "tenant-a", name: "School A", school_code: "ET-A", plan: "trial" });
    DB.staff.push({ id: "staff-a", tenant_id: "tenant-a", name: "Teacher A", username: "teacher", active: 1, must_change_login: 0 });
    DB.classes.push({ staff_id: "staff-a", stream: "Grade 1 A" });
    DB.services.push({ staff_id: "staff-a", service: "schemes" });
    DB.kicdDesigns.push({ id: "numbers-1", tenant_id: "tenant-a", category: "regular", level: "Lower Primary", grade: "Grade 1", subject_id: "math_p", strand: "Numbers", sub_strand: "Whole Numbers", suggested_lessons: 1, outcomes: '["count objects"]', experiences: '["count objects using counters"]', inquiry: '["How can we count?"]', resources: '["counters"]', assessment: '["observation"]', status: "active" });
    const token = "scheme-route-smoke-token";
    const tokenHash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", textEncoder.encode(token))));
    DB.staffSessions.push({ token_hash: tokenHash, staff_id: "staff-a", expires_at: new Date(Date.now() + 60_000).toISOString() });
    const calendar = { startWeek: 1, endWeek: 2, firstLesson: 1, lastLesson: 1, lessonsPerWeek: 1, breakWeeks: [2] };
    const send = (stream: string) => handleApi(new Request("https://school.example/api/schemes/generate", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ stream, subjectId: "math_p", term: "Term 1 2027", selections: [{ strand: "Numbers", subStrand: "Whole Numbers", lessons: 1 }], calendar, fitToTerm: false, save: true }),
    }), { DB }, null);

    const response = await send("Grade 1 A");
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ saved: true, created: 1, rows: [{ week: 1, strand: "Numbers", subStrand: "Whole Numbers" }] });
    expect(DB.schemeRows).toHaveLength(1);
    const outOfScope = await send("Grade 2 B");
    expect(outOfScope.status).toBe(403);
    expect(DB.schemeRows).toHaveLength(1);
  });
});

describe("production request and review validation", () => {
  async function teacherDb(services: string[]) {
    const DB = new MemoryDb();
    DB.tenants.push({ id: "tenant-a", name: "School A", school_code: "ET-A", plan: "trial" });
    DB.staff.push({ id: "staff-a", tenant_id: "tenant-a", name: "Teacher A", username: "teacher", active: 1, must_change_login: 0 });
    DB.classes.push({ staff_id: "staff-a", stream: "Grade 1 A" });
    services.forEach((service) => DB.services.push({ staff_id: "staff-a", service }));
    DB.learners.push({ id: "learner-a", tenant_id: "tenant-a", name: "Learner A", stream: "Grade 1 A" });
    const token = `validation-test-${services.join("-")}`;
    const tokenHash = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", textEncoder.encode(token))));
    DB.staffSessions.push({ token_hash: tokenHash, staff_id: "staff-a", expires_at: new Date(Date.now() + 60_000).toISOString() });
    const send = (path: string, body: unknown) => handleApi(new Request(`https://school.example${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }), { DB }, null);
    return { DB, token, send };
  }

  it("rejects oversized and malformed JSON requests", async () => {
    const { DB, token } = await teacherDb(["attendance"]);
    const unauthenticated = await handleApi(new Request("https://school.example/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://school.example" },
      body: "{",
    }), { DB }, null);
    expect(unauthenticated.status).toBe(401);

    const tooLarge = await handleApi(new Request("https://school.example/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "Content-Length": String(8 * 1024 * 1024 + 1) },
      body: "{}",
    }), { DB }, null);
    expect(tooLarge.status).toBe(413);

    const malformed = await handleApi(new Request("https://school.example/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: "{",
    }), { DB }, null);
    expect(malformed.status).toBe(400);
    expect(DB.attendance).toHaveLength(0);
  });

  it("rejects any invalid attendance item before writing the valid items in that batch", async () => {
    const { DB, send } = await teacherDb(["attendance"]);
    const mixed = await send("/api/attendance", { items: [
      { learnerId: "learner-a", day: "2026-12-12", status: "present" },
      { learnerId: "learner-a", day: "2026-12-13", status: "excused" },
    ] });
    expect(mixed.status).toBe(400);
    expect(DB.attendance).toHaveLength(0);

    const invalidDate = await send("/api/attendance", { items: [
      { learnerId: "learner-a", day: "2026-02-30", status: "absent" },
    ] });
    expect(invalidDate.status).toBe(400);
    expect(DB.attendance).toHaveLength(0);

    const tooMany = await send("/api/attendance", { items: Array.from({ length: 201 }, (_, index) => ({
      learnerId: "learner-a", day: `2026-12-${String(index + 1).padStart(2, "0")}`, status: "present",
    })) });
    expect(tooMany.status).toBe(400);
    expect(DB.attendance).toHaveLength(0);
  });

  it("rejects impossible dates for pipeline plan and taught writes without creating records", async () => {
    const { DB, send } = await teacherDb(["lesson_plans", "recordwork"]);
    DB.schemeRows.push({
      id: "scheme-date-test", tenant_id: "tenant-a", stream: "Grade 1 A", subject_id: "math_p",
      term: "Term 1", week: 1, lesson: 1, strand: "Numbers", sub_strand: "Whole Numbers",
      outcomes: "Count objects", experiences: "Use counters", inquiry: "How many?", resources: "Counters", assessment: "Observation",
    });

    const plan = await send("/api/pipeline/plan", { schemeId: "scheme-date-test", lessonDate: "2026-02-30" });
    expect(plan.status).toBe(400);
    expect(DB.lesson_plans).toHaveLength(0);

    const taught = await send("/api/pipeline/taught", { schemeId: "scheme-date-test", day: "not-a-date" });
    expect(taught.status).toBe(400);
    expect(DB.record_of_work).toHaveLength(0);
  });

  it("filters mobile lesson-plan read-back by stream and subject without escaping teacher scope", async () => {
    const { DB, token } = await teacherDb(["lesson_plans"]);
    DB.lesson_plans.push(
      {
        id: "lp_sync_mobile-plan-001", tenant_id: "tenant-a", staff_id: "staff-a", author: "Teacher A",
        stream: "Grade 1 A", subject_id: "math_p", lesson_date: "2026-12-12", topic: "Whole Numbers",
        sub_strand: "Counting", scheme_id: "scheme-1", term: "Term 1", week: 1, lesson: 2,
        strand: "Numbers", content: JSON.stringify({ sec1: "Count objects", sec2: "How many?" }), updated_at: "2026-12-12",
      },
      {
        id: "wrong-stream", tenant_id: "tenant-a", staff_id: "staff-a", author: "Teacher A",
        stream: "Grade 2 B", subject_id: "math_p", lesson_date: "2026-12-12", topic: "Out of scope",
        content: "{}",
      },
      {
        id: "wrong-subject", tenant_id: "tenant-a", staff_id: "staff-a", author: "Teacher A",
        stream: "Grade 1 A", subject_id: "eng_p", lesson_date: "2026-12-12", topic: "English",
        content: "{}",
      },
    );
    const response = await handleApi(new Request(
      "https://school.example/api/lesson-plans?stream=Grade%201%20A&subject=math_p",
      { headers: { Authorization: `Bearer ${token}` } },
    ), { DB }, null);

    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.plans).toHaveLength(1);
    expect(result.plans[0]).toMatchObject({
      id: "lp_sync_mobile-plan-001", stream: "Grade 1 A", subjectId: "math_p",
      content: { sec1: "Count objects", sec2: "How many?" },
    });
  });

  it("prevalidates every HOD review ID and self-review restriction before applying the batch", async () => {
    const { DB, send } = await teacherDb(["hod"]);
    DB.record_of_work.push(
      { id: "record-other", tenant_id: "tenant-a", staff_id: "staff-b", stream: "Grade 1 A" },
      { id: "record-self", tenant_id: "tenant-a", staff_id: "staff-a", stream: "Grade 1 A" },
    );

    const selfReviewBatch = await send("/api/pipeline/review", {
      ids: ["record-other", "record-self"], status: "approved",
    });
    expect(selfReviewBatch.status).toBe(403);
    expect(DB.record_of_work.every((record) => !record.review_status)).toBe(true);

    const missingRecordBatch = await send("/api/pipeline/review", {
      ids: ["record-other", "not-in-this-school"], status: "approved",
    });
    expect(missingRecordBatch.status).toBe(404);
    expect(DB.record_of_work.every((record) => !record.review_status)).toBe(true);

    const valid = await send("/api/pipeline/review", { ids: ["record-other"], status: "approved" });
    expect(valid.status).toBe(200);
    expect(await valid.json()).toMatchObject({ ok: true, updated: 1 });
    expect(DB.record_of_work.find((record) => record.id === "record-other").review_status).toBe("approved");
  });
});
