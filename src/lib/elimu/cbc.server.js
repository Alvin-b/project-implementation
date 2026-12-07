// @ts-nocheck
// CBC extension modules: competencies, portfolios, KNEC SBA, CSL, pre-primary,
// senior pathways, SNE/IEPs, clubs, textbooks, capitation, welfare records,
// parent access links, TPAD evidence and KEMIS export. All rows live in
// cbc_records (one row per entry, module-specific fields in `data` JSON).

export const CBC_MODULES = {
  competencies: { service: "cbc" },
  values: { service: "cbc", learner: true },
  portfolio: { service: "cbc", learner: true },
  sba: { service: "cbc", learner: true },
  csl: { service: "cbc" },
  preprimary: { service: "cbc", learner: true },
  senior: { service: "cbc", learner: true },
  sne: { service: "cbc", learner: true },
  clubs: { service: "cbc", learner: true },
  textbooks: { service: "welfare", learner: true },
  discipline: { service: "cbc_discipline", learner: true },
  health: { service: "cbc_health", learner: true },
  feeding: { service: "welfare" },
  capitation: { service: null }, // admin only
};

// Server-side allowlists reject arbitrary fields in the flexible JSON column.
const CBC_DATA_FIELDS = {
  competencies: new Set(["subject", "strand", "subStrand", "competency", "level", "tool", "evidence", "feedback", "reflection", "nextStep", "ratings", "values", "value", "comment", "activity", "evidenceStatus", "criteriaSummary", "isCsl"]),
  values: new Set(["value", "context", "level", "tool", "evidence", "feedback", "reflection", "nextStep"]),
  portfolio: new Set(["subject", "strand", "outcome", "tool", "competency", "value", "note", "reflection", "nextStep", "consent"]),
  sba: new Set(["assessment", "subject", "score", "level"]), csl: new Set(["members", "activity", "reflection", "level"]),
  preprimary: new Set(["area", "rating", "note"]), senior: new Set(["pathway", "track", "placement", "status"]),
  sne: new Set(["need", "accommodations", "progress"]), clubs: new Set(["kind", "role", "achievement"]),
  textbooks: new Set(["subject", "copy", "status"]), discipline: new Set(["action", "informed"]),
  health: new Set(["treatment", "referred"]), feeding: new Set(["served", "note"]), capitation: new Set(["kind", "votehead", "amount"]),
};
const CBC_REQUIRED_DATA_FIELDS = {
  competencies: ["activity", "evidence"],
  values: ["value", "context", "level", "tool", "evidence"],
  sba: ["assessment", "subject", "score"],
  preprimary: ["area", "rating"],
  senior: ["pathway"],
  sne: ["need"],
  clubs: ["kind"],
  textbooks: ["subject", "status"],
  feeding: ["served"],
  capitation: ["kind", "amount"],
};
const COMPETENCY_LEVELS = new Set(["EE", "ME", "AE", "BE"]);

function isValidCompetencyRatings(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length <= 30 && entries.every(([key, level]) => key.length <= 80 && COMPETENCY_LEVELS.has(String(level)));
}

const parseData = (v) => { try { return JSON.parse(v || "{}"); } catch { return {}; } };

function recordJson(r) {
  return {
    id: r.id, module: r.module, learnerId: r.learner_id, learnerName: r.learner_name || "",
    stream: r.stream, author: r.author, title: r.title, day: r.day, term: r.term,
    data: parseData(r.data), createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

function canUseModule(access, mod, method) {
  const def = CBC_MODULES[mod];
  if (!def) return false;
  if (access.role === "admin") return true;
  if (!def.service) return false;
  if (access.services.has(def.service)) return true;
  // Report cards read learner evidence even without the CBC service.
  return (mod === "competencies" || mod === "values") && method === "GET" && access.services.has("reportcards");
}

async function randomToken() {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(36).padStart(2, "0")).join("").slice(0, 20).toUpperCase();
}

const PARENT_LINK_TTL_MS = 180 * 24 * 60 * 60 * 1000;

export function parentLinkExpiresAt(createdAt) {
  const value = String(createdAt || "");
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const withZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : `${normalized}Z`;
  const created = Date.parse(withZone);
  return Number.isFinite(created) ? new Date(created + PARENT_LINK_TTL_MS) : null;
}

export async function handleParentPublic(path, method, body, q, env, h) {
  const { json2, err, sha256Hex } = h;
  if (path !== "/api/parent/view" && path !== "/api/parent/ack") return null;
  const code = String((method === "GET" ? q.get("code") : body.code) || "").trim().toUpperCase();
  if (code.length < 10) return err(400, "VALIDATION", "Enter the access code from the school");
  const link = await env.DB.prepare("SELECT * FROM parent_links WHERE token_hash = ?").bind(await sha256Hex(code)).first();
  if (!link) return err(404, "NOT_FOUND", "That access code is not valid");
  const expiresAt = parentLinkExpiresAt(link.created_at);
  if (!expiresAt || expiresAt.getTime() <= Date.now()) return err(404, "NOT_FOUND", "That access code has expired");
  if (path === "/api/parent/ack" && method === "POST") {
    const term = String(body.term || "").trim();
    if (!["Term 1", "Term 2", "Term 3"].includes(term)) return err(400, "VALIDATION", "Choose a valid report term");
    // Existing schema supports term-level acknowledgment only; binding to a
    // report ID/version requires a Lovable-managed schema change.
    await env.DB.prepare("UPDATE parent_links SET acknowledged_at = ?, acknowledged_term = ? WHERE token_hash = ?")
      .bind(new Date().toISOString().slice(0, 19).replace("T", " "), term, link.token_hash).run();
    return json2({ ok: true });
  }
  const learner = await env.DB.prepare("SELECT * FROM learners WHERE id = ? AND tenant_id = ?").bind(link.learner_id, link.tenant_id).first();
  if (!learner) return err(404, "NOT_FOUND", "Learner record no longer exists");
  const [tenant, marks, att] = await Promise.all([
    env.DB.prepare("SELECT name FROM tenants WHERE id = ?").bind(link.tenant_id).first(),
    env.DB.prepare("SELECT subject_id, score, rubric FROM marks WHERE tenant_id = ? AND learner_id = ?").bind(link.tenant_id, learner.id).all(),
    env.DB.prepare("SELECT status FROM attendance WHERE tenant_id = ? AND learner_id = ?").bind(link.tenant_id, learner.id).all(),
  ]);
  const present = att.results.filter((a) => a.status !== "absent" && a.status !== "Absent").length;
  return json2({
    school: tenant?.name || "",
    learner: { name: learner.name, gradeLevel: learner.grade_level },
    marks: marks.results.map((m) => ({ subjectId: m.subject_id, score: m.score, rubric: m.rubric })),
    attendancePct: att.results.length ? Math.round((present / att.results.length) * 100) : learner.attendance_pct,
    // No personal financial data, identifiable admission number, detailed
    // competency evidence, or class-wide homework in a bearer-link response.
    competencies: null,
    homework: [],
    acknowledgedAt: link.acknowledged_at, acknowledgedTerm: link.acknowledged_term,
  });
}

export async function handleCbc(path, method, body, q, env, access, author, h) {
  const { json2, err, uuid, assertLearnersInScope, toCsv, sha256Hex } = h;
  const tenant = access.tenant;
  const isAdmin = access.role === "admin";

  if (path === "/api/cbc/file" && method === "GET") {
    const row = await env.DB.prepare("SELECT * FROM cbc_records WHERE id = ? AND tenant_id = ?").bind(q.get("id") || "", tenant.id).first();
    if (!row || !canUseModule(access, row.module, "GET")) return err(404, "NOT_FOUND", "File not found");
    if (!isAdmin && !access.streams.includes(row.stream)) return err(403, "OUT_OF_SCOPE", "Outside your classes");
    const file = parseData(row.data).file;
    if (!file?.path || !env.STORAGE || !String(file.path).startsWith(`${tenant.id}/${row.id}/`)) return err(404, "NOT_FOUND", "No file attached");
    const { data, error } = await env.STORAGE.createSignedUrl(file.path, 300);
    if (error) return err(500, "STORAGE", "Could not open file");
    return json2({ url: data.signedUrl });
  }

  if (path === "/api/cbc/sba.csv" && method === "GET") {
    if (!canUseModule(access, "sba", "GET")) return err(403, "SERVICE_DENIED", "This module is not enabled for your account");
    const rows = await listRecords(env, access, "sba", q);
    const csv = toCsv([
      ["Assessment", "KNEC/Assessment No", "UPI", "Learner", "Class", "Learning Area", "Task", "Term", "Score", "Performance Level"],
      ...rows.map((r) => [r.data.assessment, r.data.knecNo || "", r.data.upi || "", r.learnerName, r.stream, r.data.subject, r.title, r.term, r.data.score, r.data.level]),
    ]);
    return new Response(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="knec-sba.csv"', "Cache-Control": "private, no-store" } });
  }

  if (path === "/api/kemis.csv" && method === "GET") {
    if (!isAdmin) return err(403, "FORBIDDEN", "Admin only");
    const res = await env.DB.prepare("SELECT * FROM learners WHERE tenant_id = ? ORDER BY stream, name").bind(tenant.id).all();
    const csv = toCsv([
      ["UPI", "Admission No", "Full Name", "Gender", "Grade", "Class/Stream", "Boarding", "KNEC/Assessment No", "Guardian Phone"],
      ...res.results.map((l) => [l.nemis_upi || "", l.admission_no, l.name, l.gender, l.grade_level, l.stream, l.boarding ? "Boarder" : "Day", l.knec_no || "", l.guardian_phone || ""]),
    ]);
    return new Response(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="kemis-learners.csv"', "Cache-Control": "private, no-store" } });
  }

  if (path === "/api/tpad" && method === "GET") {
    if (!isAdmin) return err(403, "FORBIDDEN", "Admin only");
    const from = q.get("from") || "0000-00-00";
    const t = tenant.id;
    const [staff, lp, rw, sch, prog, tt] = await Promise.all([
      env.DB.prepare("SELECT id, name, active FROM staff WHERE tenant_id = ? ORDER BY name").bind(t).all(),
      env.DB.prepare("SELECT staff_id, COUNT(*) AS n FROM lesson_plans WHERE tenant_id = ? AND lesson_date >= ? GROUP BY staff_id").bind(t, from).all(),
      env.DB.prepare("SELECT staff_id, COUNT(*) AS n FROM record_of_work WHERE tenant_id = ? AND day >= ? GROUP BY staff_id").bind(t, from).all(),
      env.DB.prepare("SELECT staff_id, COUNT(*) AS n FROM scheme_rows WHERE tenant_id = ? GROUP BY staff_id").bind(t).all(),
      env.DB.prepare("SELECT staff_id, COUNT(*) AS n FROM progress_records WHERE tenant_id = ? AND day >= ? GROUP BY staff_id").bind(t, from).all(),
      env.DB.prepare("SELECT staff_id, COUNT(*) AS n FROM timetable_entries WHERE tenant_id = ? GROUP BY staff_id").bind(t).all(),
    ]);
    const m = (res) => Object.fromEntries(res.results.map((r) => [r.staff_id, Number(r.n)]));
    const [a, b, c, d, e] = [m(lp), m(rw), m(sch), m(prog), m(tt)];
    return json2({
      teachers: staff.results.map((s) => {
        const weekly = e[s.id] || 0;
        const taught = b[s.id] || 0;
        return {
          id: s.id, name: s.name, active: !!s.active,
          lessonPlans: a[s.id] || 0, recordsOfWork: taught, schemeRows: c[s.id] || 0,
          progressNotes: d[s.id] || 0, weeklyLessons: weekly,
        };
      }),
    });
  }

  if (path === "/api/parent-links" && method === "DELETE") {
    if (!isAdmin && !access.services.has("cbc")) return err(403, "SERVICE_DENIED", "This module is not enabled for your account");
    const learnerId = String(body.learnerId || "");
    const denied = await assertLearnersInScope(env, access, [learnerId]);
    if (denied) return denied;
    await env.DB.prepare("DELETE FROM parent_links WHERE tenant_id = ? AND learner_id = ?").bind(tenant.id, learnerId).run();
    return json2({ ok: true });
  }
  if (path === "/api/parent-links" && method === "POST") {
    if (!isAdmin && !access.services.has("cbc")) return err(403, "SERVICE_DENIED", "This module is not enabled for your account");
    const learnerId = String(body.learnerId || "");
    const denied = await assertLearnersInScope(env, access, [learnerId]);
    if (denied) return denied;
    const l = await env.DB.prepare("SELECT id FROM learners WHERE id = ? AND tenant_id = ?").bind(learnerId, tenant.id).first();
    if (!l) return err(404, "NOT_FOUND", "Learner not found");
    const code = await randomToken();
    await env.DB.prepare("DELETE FROM parent_links WHERE tenant_id = ? AND learner_id = ?").bind(tenant.id, learnerId).run();
    await env.DB.prepare("INSERT INTO parent_links (token_hash, tenant_id, learner_id) VALUES (?, ?, ?)").bind(await sha256Hex(code), tenant.id, learnerId).run();
    return json2({ code });
  }
  if (path === "/api/parent-links" && method === "GET") {
    if (!isAdmin && !access.services.has("cbc")) return err(403, "SERVICE_DENIED", "This module is not enabled for your account");
    let streamFilter = "";
    const binds = [tenant.id];
    if (!isAdmin) {
      if (!access.streams.length) return json2({ links: [] });
      streamFilter = ` AND l.stream IN (${access.streams.map(() => "?").join(",")})`;
      binds.push(...access.streams);
    }
    const res = await env.DB.prepare(
      `SELECT p.learner_id, p.created_at, p.acknowledged_at, p.acknowledged_term
         FROM parent_links p JOIN learners l ON l.id = p.learner_id AND l.tenant_id = p.tenant_id
        WHERE p.tenant_id = ?${streamFilter}`
    ).bind(...binds).all();
    return json2({ links: res.results.map((r) => ({
      learnerId: r.learner_id,
      expiresAt: parentLinkExpiresAt(r.created_at)?.toISOString() || null,
      acknowledgedAt: r.acknowledged_at,
      acknowledgedTerm: r.acknowledged_term
    })) });
  }

  if (path !== "/api/cbc") return null;
  const mod = String((method === "GET" ? q.get("module") : body.module) || "");
  if (!CBC_MODULES[mod]) return err(400, "VALIDATION", "Unknown module");
  if (!canUseModule(access, mod, method)) return err(403, "SERVICE_DENIED", "This module is not enabled for your account");

  if (method === "GET") return json2({ records: await listRecords(env, access, mod, q) });

  if (method === "DELETE") {
    const row = await env.DB.prepare("SELECT * FROM cbc_records WHERE id = ? AND tenant_id = ? AND module = ?").bind(String(body.id || ""), tenant.id, mod).first();
    if (!row) return err(404, "NOT_FOUND", "Record not found");
    if (!isAdmin && !access.streams.includes(row.stream)) return err(403, "OUT_OF_SCOPE", "Outside your classes");
    const file = parseData(row.data).file;
    if (file?.path && env.STORAGE && String(file.path).startsWith(`${tenant.id}/${row.id}/`)) await env.STORAGE.remove([file.path]).catch(() => {});
    await env.DB.prepare("DELETE FROM cbc_records WHERE id = ? AND tenant_id = ? AND module = ?").bind(row.id, tenant.id, mod).run();
    return json2({ ok: true });
  }

  if (method === "POST" || method === "PUT") {
    const def = CBC_MODULES[mod];
    const data = body.data && typeof body.data === "object" && !Array.isArray(body.data) ? { ...body.data } : {};
    const fieldKeys = CBC_DATA_FIELDS[mod];
    if (body.data !== undefined && (!body.data || typeof body.data !== "object" || Array.isArray(body.data))) {
      return err(400, "VALIDATION", "Record data must be an object");
    }
    for (const [key, value] of Object.entries(data)) {
      if (!fieldKeys?.has(key)) return err(400, "VALIDATION", `Unsupported ${mod} field: ${key}`);
      if (mod === "competencies" && (key === "ratings" || key === "values")) {
        if (!isValidCompetencyRatings(value)) return err(400, "VALIDATION", `Invalid competency ${key}`);
        continue;
      }
      if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") return err(400, "VALIDATION", `Invalid ${mod} field: ${key}`);
      if (String(value).length > 4000) return err(400, "VALIDATION", `${mod} field is too long: ${key}`);
    }
    for (const key of CBC_REQUIRED_DATA_FIELDS[mod] || []) {
      if (data[key] === undefined || String(data[key]).trim() === "") return err(400, "VALIDATION", `${key} is required for ${mod}`);
    }
    if (mod !== "values" && !String(body.title || "").trim()) return err(400, "VALIDATION", "Title is required");
    const title = String(body.title || "").trim().slice(0, 300);
    const day = String(body.day || "").slice(0, 10);
    if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) return err(400, "VALIDATION", "Date must use YYYY-MM-DD format");
    const term = String(body.term || "").slice(0, 40);
    let existing = null;
    if (method === "PUT") {
      existing = await env.DB.prepare("SELECT * FROM cbc_records WHERE id = ? AND tenant_id = ? AND module = ?").bind(String(body.id || ""), tenant.id, mod).first();
      if (!existing) return err(404, "NOT_FOUND", "Record not found");
      if (!isAdmin && !access.streams.includes(existing.stream)) return err(403, "OUT_OF_SCOPE", "Outside your classes");
      const oldFile = parseData(existing.data).file;
      if (oldFile?.path && !String(oldFile.path).startsWith(`${tenant.id}/${existing.id}/`)) return err(404, "NOT_FOUND", "File not found");
      if (oldFile && !data.file) data.file = oldFile;
    }
    if (body.file && (typeof body.file.base64 !== "string" || !body.file.base64)) return err(400, "VALIDATION", "Upload a valid file");
    if (body.file && !env.STORAGE) return err(503, "STORAGE_UNAVAILABLE", "Evidence storage is not configured; the file was not saved");
    if (body.file && body.file.base64.length > 7 * 1024 * 1024) return err(400, "VALIDATION", "Files must be 5 MB or smaller");
    const allowedEvidenceTypes = new Set(["image/jpeg", "image/png", "image/gif", "image/webp", "audio/mpeg", "audio/wav", "audio/ogg", "audio/webm", "video/mp4", "video/webm", "video/ogg", "application/pdf"]);
    if (body.file && !allowedEvidenceTypes.has(String(body.file.type || "").toLowerCase())) return err(400, "VALIDATION", "Use a supported image, audio, video, or PDF file");
    if (data.file && !body.file && !(existing && data.file.path === parseData(existing.data).file?.path)) return err(400, "VALIDATION", "File metadata cannot be supplied directly");
    let learnerId = existing ? existing.learner_id : String(body.learnerId || "");
    let stream = existing ? existing.stream : String(body.stream || "");
    if ((def.learner || mod === "competencies") && !learnerId) return err(400, "VALIDATION", "Choose a learner");
    if (learnerId && !existing) {
      const denied = await assertLearnersInScope(env, access, [learnerId]);
      if (denied) return denied;
      const l = await env.DB.prepare("SELECT stream FROM learners WHERE id = ? AND tenant_id = ?").bind(learnerId, tenant.id).first();
      if (!l) return err(404, "NOT_FOUND", "Learner not found");
      stream = l.stream;
    } else if (!learnerId && !isAdmin && !access.streams.includes(stream)) {
      return err(403, "OUT_OF_SCOPE", "Choose one of your assigned classes");
    }
    if (mod === "sba") {
      const score = Number(data.score);
      if (!Number.isFinite(score) || score < 0 || score > 100) return err(400, "VALIDATION", "Score must be between 0 and 100");
      data.score = Math.round(score);
      data.level = scoreLevel(data.score);
    }
    if (mod === "capitation") {
      const amt = Number(data.amount);
      if (!Number.isFinite(amt) || amt <= 0) return err(400, "VALIDATION", "Enter an amount above zero");
      data.amount = Math.round(amt);
    }
    const id = existing ? existing.id : `cbc_${uuid()}`;
    if (body.file && body.file.base64 && env.STORAGE) {
      let raw;
      try { raw = Uint8Array.from(atob(String(body.file.base64)), (c) => c.charCodeAt(0)); }
      catch { return err(400, "VALIDATION", "File encoding is invalid"); }
      if (raw.length > 5 * 1024 * 1024) return err(400, "VALIDATION", "Files must be 5 MB or smaller");
      const name = String(body.file.name || "evidence").replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
      const fpath = `${tenant.id}/${id}/${Date.now()}_${name}`;
      const { error } = await env.STORAGE.upload(fpath, raw, { contentType: String(body.file.type || "application/octet-stream"), upsert: true });
      if (error) return err(500, "STORAGE", "Could not save the file");
      if (data.file?.path && String(data.file.path).startsWith(`${tenant.id}/${id}/`)) await env.STORAGE.remove([data.file.path]).catch(() => {});
      data.file = { path: fpath, name, type: String(body.file.type || "") };
    }
    const json = JSON.stringify(data);
    const now = new Date().toISOString().slice(0, 19).replace("T", " ");
    if (existing) {
      await env.DB.prepare("UPDATE cbc_records SET title = ?, day = ?, term = ?, data = ?, updated_at = ? WHERE id = ? AND tenant_id = ? AND module = ?").bind(title, day, term, json, now, id, tenant.id, mod).run();
    } else {
      await env.DB.prepare(
        "INSERT INTO cbc_records (id, tenant_id, module, learner_id, stream, staff_id, author, title, day, term, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(id, tenant.id, mod, learnerId, stream, access.staff ? access.staff.id : "", author, title, day, term, json, now, now).run();
    }
    return json2({ ok: true, id });
  }
  return err(405, "METHOD", "Method not allowed");
}

export function scoreLevel(score) {
  return score >= 80 ? "EE" : score >= 60 ? "ME" : score >= 40 ? "AE" : "BE";
}

async function listRecords(env, access, mod, q) {
  const binds = [access.tenant.id, mod];
  let where = "r.tenant_id = ? AND r.module = ?";
  if (access.role !== "admin") {
    if (!access.streams.length) return [];
    where += ` AND r.stream IN (${access.streams.map(() => "?").join(",")})`;
    binds.push(...access.streams);
  }
  const learnerId = q.get("learnerId");
  if (learnerId) { where += " AND r.learner_id = ?"; binds.push(learnerId); }
  const res = await env.DB.prepare(
    `SELECT r.*, l.name AS learner_name, l.nemis_upi, l.knec_no FROM cbc_records r LEFT JOIN learners l ON l.id = r.learner_id
      WHERE ${where} ORDER BY r.created_at DESC LIMIT 1000`
  ).bind(...binds).all();
  return res.results.map((r) => {
    const j = recordJson(r);
    if (mod === "sba") { j.data.upi = r.nemis_upi || ""; j.data.knecNo = r.knec_no || ""; }
    return j;
  });
}
