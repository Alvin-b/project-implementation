// @ts-nocheck
// Curriculum pacing: "We lost time" pace adjuster and formative assessment
// generated from taught sub-strands. Pure scheduling logic lives in
// src/elimu/lib/scheme-schedule.ts so the mobile app can mirror it offline.
import { adjustPace, buildAssessment } from "../../elimu/lib/scheme-schedule";

const scopeOk = (access, stream) => access.role !== "teacher" || (access.streams || []).includes(stream);
const str = (v, max) => typeof v === "string" && v.trim() && v.length <= max ? v.trim() : null;

async function scopedRows(env, access, stream, subjectId, term) {
  const rows = await env.DB.prepare(
    "SELECT id, week, lesson, strand, sub_strand, outcomes, inquiry, assessment FROM scheme_rows WHERE tenant_id = ? AND stream = ? AND subject_id = ? AND term = ? ORDER BY week, lesson"
  ).bind(access.tenant.id, stream, subjectId, term).all();
  const taught = await env.DB.prepare(
    "SELECT scheme_id FROM record_of_work WHERE tenant_id = ? AND stream = ? AND subject_id = ? AND term = ? AND scheme_id <> ''"
  ).bind(access.tenant.id, stream, subjectId, term).all();
  return { rows: rows.results || [], taughtIds: new Set((taught.results || []).map((r) => r.scheme_id)) };
}

export async function handlePace(path, method, body, q, env, access, h) {
  if (path === "/api/schemes/adjust-pace" && method === "POST") {
    const stream = str(body.stream, 80), subjectId = str(body.subjectId, 40), term = str(body.term, 40);
    const lost = Number(body.lostLessons), fromWeek = Number(body.fromWeek || 1);
    const c = body.calendar || {};
    if (!stream || !subjectId || !term) return h.err(400, "VALIDATION", "stream, subjectId and term are required");
    if (!Number.isInteger(lost) || lost < 1 || lost > 200) return h.err(400, "VALIDATION", "lostLessons must be between 1 and 200");
    if (!Number.isInteger(fromWeek) || fromWeek < 1 || fromWeek > 40) return h.err(400, "VALIDATION", "fromWeek must be between 1 and 40");
    if (!scopeOk(access, stream)) return h.err(403, "OUT_OF_SCOPE", "You can only adjust schemes for your assigned classes");
    const { rows, taughtIds } = await scopedRows(env, access, stream, subjectId, term);
    if (!rows.length) return h.err(404, "NO_SCHEME", "There is no scheme for this class, learning area and term");
    const maxWeek = Math.max(...rows.map((r) => Number(r.week)));
    const calendar = {
      startWeek: Number(c.startWeek) || 1, endWeek: Number(c.endWeek) || Math.max(13, maxWeek),
      firstLesson: 1, lastLesson: Number(c.lessonsPerWeek) || Math.max(1, ...rows.map((r) => Number(r.lesson) || 1)),
      lessonsPerWeek: Number(c.lessonsPerWeek) || Math.max(1, ...rows.map((r) => Number(r.lesson) || 1)),
      breakWeeks: Array.isArray(c.breakWeeks) ? c.breakWeeks.filter(Number.isInteger) : [],
      examWeeks: Array.isArray(c.examWeeks) ? c.examWeeks.filter((e) => Number.isInteger(e?.week)) : [],
    };
    // Assessment rows stay where they are, like taught lessons.
    const fixedIds = new Set([...taughtIds, ...rows.filter((r) => r.strand === "Assessment").map((r) => r.id)]);
    const result = adjustPace(rows.map((r) => ({ id: r.id, week: Number(r.week), lesson: Number(r.lesson) || 1 })), fixedIds, calendar, lost, fromWeek);
    if (!result) return h.err(400, "VALIDATION", "Could not adjust the pace");
    if (body.preview) return h.json2({ preview: true, ...result, taught: taughtIds.size });
    // Two passes avoid transient slot clashes while rows move forward.
    for (const m of result.moves) {
      await env.DB.prepare("UPDATE scheme_rows SET week = ?, lesson = ?, updated_at = datetime('now') WHERE id = ? AND tenant_id = ?")
        .bind(m.week, m.lesson, m.id, access.tenant.id).run();
      await env.DB.prepare("UPDATE lesson_plans SET week = ?, lesson = ? WHERE scheme_id = ? AND tenant_id = ?")
        .bind(m.week, m.lesson, m.id, access.tenant.id).run();
    }
    return h.json2({ adjusted: result.moves.length, carriedOver: result.carriedOver, taught: taughtIds.size, moves: result.moves });
  }
  if (path === "/api/schemes/assessment" && method === "GET") {
    const stream = str(q.get("stream"), 80), subjectId = str(q.get("subjectId"), 40), term = str(q.get("term"), 40);
    if (!stream || !subjectId || !term) return h.err(400, "VALIDATION", "stream, subjectId and term are required");
    if (!scopeOk(access, stream)) return h.err(403, "OUT_OF_SCOPE", "Not your class");
    const { rows, taughtIds } = await scopedRows(env, access, stream, subjectId, term);
    const taught = rows.filter((r) => taughtIds.has(r.id)).map((r) => ({
      strand: r.strand, subStrand: r.sub_strand, outcomes: r.outcomes, inquiry: r.inquiry, assessment: r.assessment,
    }));
    return h.json2({ stream, subjectId, term, taughtLessons: taught.length, items: buildAssessment(taught) });
  }
  return null;
}
