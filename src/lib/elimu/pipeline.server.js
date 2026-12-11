// @ts-nocheck
// Curriculum execution pipeline: Scheme lesson -> Lesson Plan -> Record of
// Work -> HOD sign-off. Each step is one call and is idempotent per scheme row.

export const REVIEW_STATUSES = ["pending", "approved", "returned"];

const today = () => new Date().toISOString().slice(0, 10);
const isValidIsoDate = (value) => typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
  new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
const bullets = (text) =>
  String(text || "").split(/\n|•|;/).map((s) => s.trim()).filter(Boolean);

export function canReview(access) {
  return access.role === "admin" || access.services.has("hod");
}

/** Lesson plan sections filled from a scheme row (keys match LessonPlans.tsx). */
export function planContentFromScheme(s) {
  const topic = s.sub_strand || s.strand || "";
  const outcomes = bullets(s.outcomes);
  const experiences = bullets(s.experiences);
  return {
    sec1: outcomes.length
      ? `By the end of the lesson the learner should be able to:\n${outcomes.map((o) => `• ${o}`).join("\n")}`
      : "",
    sec3: "Communication and collaboration; Critical thinking and problem solving; Learning to learn",
    sec2: String(s.inquiry || "").trim(),
    sec6: String(s.resources || "").trim(),
    sec13: "Whole class, then groups of 4–5 learners, then individual work",
    sec7: `Review the previous lesson and pose the key inquiry question on ${topic}.`,
    sec8: experiences.length
      ? experiences.map((e, i) => `Step ${i + 1}: ${e}`).join("\n")
      : `Step 1: Introduce ${topic}.\nStep 2: Learners explore in groups.\nStep 3: Groups share and the teacher consolidates.`,
    sec9: `Summarise the key points of ${topic} and check understanding${s.assessment ? ` (${String(s.assessment).trim()})` : ""}.`,
    sec10: `Learners practise ${topic} at home or in the school environment.`,
    sec12: "",
  };
}

async function schemeRow(env, access, schemeId, err) {
  const s = await env.DB.prepare("SELECT * FROM scheme_rows WHERE id = ? AND tenant_id = ?")
    .bind(String(schemeId || ""), access.tenant.id).first();
  if (!s) return { error: err(404, "NOT_FOUND", "That scheme lesson was not found") };
  if (access.role !== "admin" && !access.streams.includes(String(s.stream))) {
    return { error: err(403, "OUT_OF_SCOPE", "That scheme lesson is outside your assigned classes") };
  }
  return { s };
}

function needService(access, service, err) {
  if (access.role === "teacher" && !access.services.has(service)) {
    return err(403, "SERVICE_DENIED", "This module is not enabled for your account");
  }
  return null;
}

export async function handlePipeline(path, method, body, q, env, access, author, h) {
  if (!path.startsWith("/api/pipeline/")) return null;
  const { json2, err, uuid } = h;
  const staffId = access.staff ? access.staff.id : "";

  if (path === "/api/pipeline/plan" && method === "POST") {
    const denied = needService(access, "lesson_plans", err);
    if (denied) return denied;
    const { s, error } = await schemeRow(env, access, body.schemeId, err);
    if (error) return error;
    const existing = await env.DB.prepare("SELECT id FROM lesson_plans WHERE tenant_id = ? AND scheme_id = ? LIMIT 1")
      .bind(access.tenant.id, s.id).first();
    if (existing) return json2({ planId: existing.id, created: false });
    const id = `lp_${uuid()}`;
    const lessonDate = body.lessonDate == null || body.lessonDate === "" ? today() : body.lessonDate;
    if (!isValidIsoDate(lessonDate)) return err(400, "VALIDATION", "Lesson date must be a valid YYYY-MM-DD date");
    await env.DB.prepare(
      `INSERT INTO lesson_plans (id, tenant_id, staff_id, author, stream, subject_id, lesson_date, topic, sub_strand,
              scheme_id, term, week, lesson, strand, content)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, access.tenant.id, staffId, author, s.stream, s.subject_id, lessonDate,
      s.sub_strand || s.strand || "Lesson", s.sub_strand || "", s.id, s.term || "",
      Number(s.week) || 0, Number(s.lesson) || 1, s.strand || "",
      JSON.stringify(planContentFromScheme(s))).run();
    return json2({ planId: id, created: true }, { status: 201 });
  }

  if (path === "/api/pipeline/taught" && method === "POST") {
    const denied = needService(access, "recordwork", err);
    if (denied) return denied;
    const { s, error } = await schemeRow(env, access, body.schemeId, err);
    if (error) return error;
    const existing = await env.DB.prepare("SELECT id FROM record_of_work WHERE tenant_id = ? AND scheme_id = ? LIMIT 1")
      .bind(access.tenant.id, s.id).first();
    if (existing) return json2({ recordId: existing.id, created: false });
    const plan = await env.DB.prepare("SELECT id FROM lesson_plans WHERE tenant_id = ? AND scheme_id = ? LIMIT 1")
      .bind(access.tenant.id, s.id).first();
    const day = body.day == null || body.day === "" ? today() : body.day;
    if (!isValidIsoDate(day)) return err(400, "VALIDATION", "Record date must be a valid YYYY-MM-DD date");
    const id = `row_${uuid()}`;
    await env.DB.prepare(
      `INSERT INTO record_of_work (id, tenant_id, staff_id, author, stream, subject_id, term, day, topic,
              strand, sub_strand, work_covered, scheme_id, lesson_plan_id, week, lesson,
              class_size, absences, homework, remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(id, access.tenant.id, staffId, author, s.stream, s.subject_id, s.term || "", day,
      s.sub_strand || s.strand || "Lesson", s.strand || "", s.sub_strand || "",
      String(body.workCovered || s.outcomes || "").trim(), s.id, plan ? plan.id : "",
      Number(s.week) || 0, Number(s.lesson) || 1, 0, "", "",
      String(body.remarks || "Taught as planned").trim()).run();
    return json2({ recordId: id, created: true }, { status: 201 });
  }

  if (path === "/api/pipeline/review" && method === "POST") {
    if (!canReview(access)) return err(403, "FORBIDDEN", "Only the admin or a Head of Department can sign off records of work");
    const status = String(body.status || "");
    if (!REVIEW_STATUSES.includes(status)) return err(400, "VALIDATION", "Choose approved, returned or pending");
    const comment = String(body.comment || "").trim().slice(0, 1000);
    if (status === "returned" && !comment) return err(400, "VALIDATION", "Add a comment telling the teacher what to correct");
    const rawIds = Array.isArray(body.ids) ? body.ids : body.id == null ? [] : [body.id];
    if (rawIds.length > 200) return err(400, "VALIDATION", "A maximum of 200 records can be reviewed at once");
    if (rawIds.some((id) => typeof id !== "string" || !id.trim())) return err(400, "VALIDATION", "Record IDs must be non-empty strings");
    const ids = [...new Set(rawIds.map((id) => id.trim()))];
    if (!ids.length) return err(400, "VALIDATION", "Choose at least one record");
    const reviewer = status === "pending" ? "" : author;
    const at = status === "pending" ? "" : new Date().toISOString().slice(0, 19).replace("T", " ");
    const placeholders = ids.map(() => "?").join(", ");
    const rows = await env.DB.prepare(
      `SELECT id, stream, staff_id FROM record_of_work WHERE tenant_id = ? AND id IN (${placeholders})`
    ).bind(access.tenant.id, ...ids).all();
    const records = rows.results || [];
    if (records.length !== ids.length) return err(404, "NOT_FOUND", "One or more records of work could not be found");
    if (access.role !== "admin" && staffId && records.some((record) => record.staff_id === staffId)) {
      return err(403, "FORBIDDEN", "You cannot sign off your own record of work");
    }
    const statements = ids.map((id) => env.DB.prepare(
        "UPDATE record_of_work SET review_status = ?, reviewed_by = ?, reviewed_at = ?, review_comment = ? WHERE id = ? AND tenant_id = ?"
      ).bind(status, reviewer, at, comment, id, access.tenant.id));
    await env.DB.batch(statements);
    return json2({ ok: true, updated: ids.length });
  }

  if (path === "/api/pipeline/status" && method === "GET") {
    const clauses = ["s.tenant_id = ?"];
    const binds = [access.tenant.id];
    for (const [key, col] of [["stream", "s.stream"], ["subject", "s.subject_id"], ["term", "s.term"]]) {
      if (q.get(key)) { clauses.push(`${col} = ?`); binds.push(q.get(key)); }
    }
    if (access.role !== "admin") {
      if (!access.streams.length) return json2({ total: 0, planned: 0, taught: 0, approved: 0, returned: 0 });
      clauses.push(`s.stream IN (${access.streams.map(() => "?").join(",")})`);
      binds.push(...access.streams);
    }
    const res = await env.DB.prepare(
      `SELECT s.id,
              (SELECT lp.id FROM lesson_plans lp WHERE lp.tenant_id = s.tenant_id AND lp.scheme_id = s.id LIMIT 1) AS plan_id,
              (SELECT rw.review_status FROM record_of_work rw WHERE rw.tenant_id = s.tenant_id AND rw.scheme_id = s.id LIMIT 1) AS review
         FROM scheme_rows s WHERE ${clauses.join(" AND ")}`
    ).bind(...binds).all();
    const rows = res.results || [];
    return json2({
      total: rows.length,
      planned: rows.filter((r) => r.plan_id).length,
      taught: rows.filter((r) => r.review).length,
      approved: rows.filter((r) => r.review === "approved").length,
      returned: rows.filter((r) => r.review === "returned").length,
    });
  }
  return null;
}
