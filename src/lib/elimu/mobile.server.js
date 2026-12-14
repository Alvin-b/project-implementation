// @ts-nocheck
import { z } from "zod";
import { examSlots, fitLessonCounts, orderCurriculum, teachingSlots } from "../../elimu/lib/scheme-schedule";

const PUBLIC_PREFIX = "/api/public/v1/";
const KEY_PATH = "/api/integrations/keys";
const text = (max) => z.string().trim().min(1).max(max);
const subjectId = z.string().trim().regex(/^[a-z0-9_]{1,40}$/);
const gradeText = text(30);
const calendarSchema = z.object({
  startWeek: z.number().int().min(1).max(40).default(1),
  endWeek: z.number().int().min(1).max(40).default(13),
  firstLesson: z.number().int().min(1).max(20).default(1),
  lastLesson: z.number().int().min(1).max(20).default(5),
  lessonsPerWeek: z.number().int().min(1).max(20).default(5),
  breakWeeks: z.array(z.number().int().min(1).max(40)).max(40).default([]),
  examWeeks: z.array(z.object({ week: z.number().int().min(1).max(40), label: z.string().trim().min(1).max(60) })).max(10).default([]),
}).superRefine((value, ctx) => {
  if (value.endWeek < value.startWeek) ctx.addIssue({ code: "custom", message: "endWeek must not be before startWeek" });
  if (value.firstLesson > value.lessonsPerWeek || value.lastLesson > value.lessonsPerWeek) {
    ctx.addIssue({ code: "custom", message: "firstLesson and lastLesson must be within lessonsPerWeek" });
  }
  if (value.startWeek === value.endWeek && value.firstLesson > value.lastLesson) {
    ctx.addIssue({ code: "custom", message: "firstLesson must not be after lastLesson in a one-week window" });
  }
});
const selectionSchema = z.object({
  strand: text(100),
  subStrand: text(140),
  lessons: z.number().int().min(1).max(100).optional(),
});
const generateSchema = z.object({
  stream: text(80),
  subjectId,
  term: text(40),
  selections: z.array(selectionSchema).max(200).default([]),
  calendar: calendarSchema.default({ startWeek: 1, endWeek: 13, firstLesson: 1, lastLesson: 5, lessonsPerWeek: 5, breakWeeks: [] }),
  fitToTerm: z.boolean().default(true),
  save: z.boolean().default(false),
  /** Mid-term start: skip selections that come before this sub-strand. */
  startFromSubStrand: z.string().trim().max(140).optional(),
});
const applyStartFrom = (selections, subStrand) => {
  if (!subStrand) return selections;
  const i = selections.findIndex((s) => s.subStrand.trim().toLowerCase() === subStrand.toLowerCase());
  return i < 0 ? selections : selections.slice(i);
};
const examRowsFor = (calendar, occupied) => {
  const used = new Set(occupied.map((s) => `${s.week}:${s.lesson}`));
  return examSlots(calendar).filter((e) => !used.has(`${e.week}:${e.lesson}`)).map((e) => ({
    week: e.week, lesson: e.lesson, strand: "Assessment", subStrand: e.label,
    outcomes: "", experiences: "", inquiry: "", resources: "", assessment: e.label, remarks: "No new content — assessment week",
  }));
};
const curriculumQuerySchema = z.object({ grade: gradeText, subject: subjectId });
const schemeQuerySchema = z.object({ stream: text(80), subjectId, term: text(40) });
const keySchema = z.object({ name: text(60).default("Mobile app") });

const canonicalStrand = (value) => {
  const label = String(value || "").trim().replace(/\s+/g, " ");
  return label.toLowerCase() === "measurements" ? "Measurement" : label;
};
const designKey = (value) => `${canonicalStrand(value.strand).toLowerCase()}::${String(value.subStrand || "").trim().replace(/\s+/g, " ").toLowerCase()}`;
const parseList = (raw) => {
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  try { const parsed = JSON.parse(raw || "[]"); return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : []; }
  catch { return []; }
};
const detailScore = (d) => d.outcomes.length * 3 + d.experiences.length * 2 + d.inquiry.length;
const outcomeText = (items) => items.length ? `${items.some((line) => /^by the end/i.test(line)) ? "" : "By the end of the lesson the learner should be able to:\n"}${items.map((line) => `• ${line}`).join("\n")}` : "";
const experienceText = (items) => items.length ? `${items.some((line) => /^the learner is guided/i.test(line)) ? "" : "The learner is guided to:\n"}${items.map((line) => `• ${line}`).join("\n")}` : "";

function gradeOf(value) {
  const input = String(value || "").trim();
  const pp = input.match(/^(?:PP|Pre[- ]?Primary)\s*([12])(?:\s|$)/i);
  if (pp) return `Pre-Primary ${pp[1]}`;
  const grade = input.match(/^Grade\s*(\d{1,2})(?:\s|$)/i);
  return grade && Number(grade[1]) >= 1 && Number(grade[1]) <= 9 ? `Grade ${Number(grade[1])}` : null;
}

function subjectAliases(id) {
  const raw = String(id || "").toLowerCase();
  const bare = raw.replace(/_p$/, "");
  const values = new Set([raw, bare, `${bare}_p`]);
  const map = {
    math: ["math_p", "math_pp", "mathematics", "mathematical_activities"],
    math_pp: ["math_p", "math", "mathematics", "mathematical_activities"],
    mathematics: ["math_p", "math"],
    eng: ["eng_p", "english", "english_activities"],
    eng_p: ["eng", "english", "english_activities"],
    lang_pp: ["eng_p", "eng", "english", "english_activities", "language_activities"],
    kis: ["kis_p", "kiswahili", "ksl"],
    kis_p: ["kis", "kiswahili", "ksl"],
    env: ["env_p", "env_pp", "environmental", "environmental_activities"],
    env_pp: ["env_p", "environmental", "environmental_activities"],
    crt: ["crt_p", "arts", "creative", "creative_arts"],
    psy_pp: ["crt_p", "arts", "creative", "creative_arts", "psychomotor_creative"],
    rel: ["rel_p", "rel_pp", "reled", "cre", "religious", "religious_education"],
    rel_pp: ["rel_p", "reled", "cre", "religious", "religious_education"],
    reled: ["rel_p", "rel", "cre", "religious"],
    agri: ["agriculture", "agriculture_nutrition"],
    isci: ["integrated_science"], sost: ["social_studies", "social"], ptech: ["pre_technical", "pre_technical_studies"],
  };
  for (const key of [raw, bare]) for (const alias of map[key] || []) values.add(alias);
  return [...values];
}

function subjectNames(id) {
  const map = {
    math_p: ["Mathematics"], math: ["Mathematics"], math_pp: ["Mathematical Activities", "Mathematics"],
    eng_p: ["English Activities", "English Language"], eng: ["English Language"], lang_pp: ["Language Activities", "English Activities"],
    kis_p: ["Kiswahili", "Kiswahili / KSL", "Kenya Sign Language"], kis: ["Kiswahili"],
    env_p: ["Environmental Activities"], env_pp: ["Environmental Activities"],
    rel_p: ["CRE", "Religious Education"], rel_pp: ["Religious Education Activities", "Religious Education"], reled: ["Religious Education", "CRE"],
    crt_p: ["Creative Activities", "Creative Arts", "Creative Arts & Movement"], psy_pp: ["Psychomotor and Creative Activities", "Creative Activities"],
    isci: ["Integrated Science"], sost: ["Social Studies"], agri: ["Agriculture", "Agriculture & Nutrition"], ptech: ["Pre-Technical Studies"], arts: ["Creative Arts & Sports"],
  };
  return map[id] || [id];
}

function validationError(parsed, h) {
  if (parsed.success) return null;
  return h.err(400, "VALIDATION", parsed.error.issues[0]?.message || "Check the request fields");
}

async function apiKeyAccess(request, env, h) {
  const token = request.headers.get("Authorization")?.match(/^Bearer\s+(etk_[a-f0-9]{64})$/i)?.[1] || "";
  if (!token) return { error: h.err(401, "UNAUTHENTICATED", "Use Authorization: Bearer <school API key>") };
  const hash = await h.sha256Hex(token);
  const key = await env.DB.prepare(
    `SELECT k.id, k.tenant_id, t.name AS school_name FROM mobile_api_keys k
       JOIN tenants t ON t.id = k.tenant_id
      WHERE k.token_hash = ? AND k.revoked_at = ''`
  ).bind(hash).first();
  if (!key) return { error: h.err(401, "UNAUTHENTICATED", "The school API key is invalid or revoked") };
  await env.DB.prepare("UPDATE mobile_api_keys SET last_used_at = datetime('now') WHERE id = ? AND tenant_id = ?").bind(key.id, key.tenant_id).run();
  return { key };
}

async function curriculumFor(env, tenantId, grade, subject, h) {
  if (h.ensureKicdLibrary) await h.ensureKicdLibrary(env, tenantId);
  const aliases = subjectAliases(subject);
  const designsResult = await env.DB.prepare(
    `SELECT * FROM kicd_designs WHERE tenant_id = ? AND grade = ? AND status <> 'disabled'
       AND subject_id IN (${aliases.map(() => "?").join(",")})`
  ).bind(tenantId, grade, ...aliases).all();
  const names = subjectNames(subject);
  let positions = { results: [] };
  try {
    positions = await env.DB.prepare(
      `SELECT strand, sub_strand, MIN(item_id) AS position FROM kicd_curriculum_items
        WHERE grade_label = ? AND subject_name IN (${names.map(() => "?").join(",")})
        GROUP BY strand, sub_strand`
    ).bind(grade, ...names).all();
  } catch { positions = { results: [] }; }
  const sourcePositions = new Map();
  for (const row of positions.results || []) {
    const key = designKey({ strand: row.strand, subStrand: row.sub_strand });
    const old = sourcePositions.get(key);
    const position = Number(row.position) || null;
    if (position && (!old || position < old)) sourcePositions.set(key, position);
  }
  const merged = new Map();
  for (const row of designsResult.results || []) {
    const d = {
      id: row.id, grade: row.grade, subjectId: row.subject_id,
      strand: canonicalStrand(row.strand), subStrand: String(row.sub_strand || "").trim(),
      outcomes: parseList(row.outcomes), experiences: parseList(row.experiences), inquiry: parseList(row.inquiry),
      resources: parseList(row.resources), assessment: parseList(row.assessment),
      suggestedLessons: Math.max(1, Number(row.suggested_lessons) || 1),
      pageStart: sourcePositions.get(designKey({ strand: row.strand, subStrand: row.sub_strand })) || null,
    };
    if (!d.strand || !d.subStrand || !d.outcomes.length || !d.experiences.length) continue;
    const key = designKey(d);
    const old = merged.get(key);
    if (!old || detailScore(d) > detailScore(old)) merged.set(key, d);
    if (old && d.pageStart && !old.pageStart) old.pageStart = d.pageStart;
  }
  return orderCurriculum([...merged.values()], subject).map(({ pageStart, ...d }) => d);
}

function publicDesign(d) {
  return {
    id: d.id, grade: d.grade, subjectId: d.subjectId, strand: d.strand, subStrand: d.subStrand,
    outcomes: d.outcomes, experiences: d.experiences, inquiry: d.inquiry,
    resources: d.resources, assessment: d.assessment, suggestedLessons: d.suggestedLessons,
  };
}

export async function handleMobilePublic(request, path, method, body, q, env, h) {
  if (!path.startsWith(PUBLIC_PREFIX)) return null;
  const known = path === `${PUBLIC_PREFIX}curriculum` || path === `${PUBLIC_PREFIX}schemes` || path === `${PUBLIC_PREFIX}schemes/generate`;
  if (!known) return h.err(404, "NOT_FOUND", "Unknown mobile API endpoint");
  if ((path.endsWith("/generate") && method !== "POST") || (!path.endsWith("/generate") && method !== "GET")) {
    return h.err(405, "METHOD", "Method not allowed");
  }
  const auth = await apiKeyAccess(request, env, h);
  if (auth.error) return auth.error;
  const tenantId = auth.key.tenant_id;

  if (path === `${PUBLIC_PREFIX}curriculum`) {
    const parsed = curriculumQuerySchema.safeParse({ grade: q.get("grade"), subject: q.get("subject") });
    const invalid = validationError(parsed, h);
    if (invalid) return invalid;
    const grade = gradeOf(parsed.data.grade);
    if (!grade) return h.err(400, "VALIDATION", "Grade must be PP1, PP2, Pre-Primary 1/2, or Grade 1–9");
    const designs = await curriculumFor(env, tenantId, grade, parsed.data.subject, h);
    return h.json2({ school: auth.key.school_name, grade, subjectId: parsed.data.subject, designs: designs.map(publicDesign) });
  }

  if (path === `${PUBLIC_PREFIX}schemes`) {
    const parsed = schemeQuerySchema.safeParse({ stream: q.get("stream"), subjectId: q.get("subjectId"), term: q.get("term") });
    const invalid = validationError(parsed, h);
    if (invalid) return invalid;
    const { stream, subjectId: subject, term } = parsed.data;
    const result = await env.DB.prepare(
      `SELECT * FROM scheme_rows WHERE tenant_id = ? AND stream = ? AND subject_id = ? AND term = ?
        ORDER BY week, lesson`
    ).bind(tenantId, stream, subject, term).all();
    return h.json2({ school: auth.key.school_name, stream, subjectId: subject, term, rows: result.results.map(h.schemeToJson) });
  }

  const parsed = generateSchema.safeParse(body);
  const invalid = validationError(parsed, h);
  if (invalid) return invalid;
  const input = parsed.data;
  const grade = gradeOf(input.stream);
  if (!grade) return h.err(400, "VALIDATION", "The class must be PP1, PP2, or Grade 1–9");
  const designs = await curriculumFor(env, tenantId, grade, input.subjectId, h);
  if (!designs.length) return h.err(404, "NO_CURRICULUM", "No curriculum content is available for this grade and learning area");
  const byKey = new Map(designs.map((d) => [designKey(d), d]));
  const unmatched = [];
  const selected = input.selections.length ? input.selections.flatMap((selection) => {
    const design = byKey.get(designKey(selection));
    if (!design) { unmatched.push({ strand: selection.strand, subStrand: selection.subStrand }); return []; }
    return [{ design, requestedLessons: selection.lessons || null }];
  }) : designs.map((design) => ({ design, requestedLessons: null }));
  if (!selected.length) return h.err(404, "NO_MATCHING_STRANDS", "None of the selected strands match the curriculum");
  const existing = await env.DB.prepare(
    "SELECT * FROM scheme_rows WHERE tenant_id = ? AND stream = ? AND subject_id = ? AND term = ?"
  ).bind(tenantId, input.stream, input.subjectId, input.term).all();
  const existingKeys = new Set(existing.results.filter((r) => String(r.outcomes || "").trim() || String(r.experiences || "").trim())
    .map((r) => designKey({ strand: r.strand, subStrand: r.sub_strand })));
  const pending = selected.filter((item) => !existingKeys.has(designKey(item.design)));
  const skippedExisting = selected.length - pending.length;
  if (!pending.length) return h.err(409, "ALREADY_GENERATED", "All selected sub-strands already have scheme rows", );
  const freeSlots = teachingSlots(input.calendar, existing.results.map((r) => ({ week: Number(r.week), lesson: Number(r.lesson) || 1 })));
  const suggested = pending.map((item) => item.requestedLessons || item.design.suggestedLessons);
  const counts = input.fitToTerm ? fitLessonCounts(suggested, freeSlots.length) : suggested;
  if (!counts) return h.err(422, "TERM_TOO_SHORT", `At least ${pending.length} free lessons are needed for the selected sub-strands`);
  const required = counts.reduce((sum, count) => sum + count, 0);
  if (required > freeSlots.length) return h.err(422, "TERM_OVERFLOW", `${required} lessons were requested but only ${freeSlots.length} free teaching slots remain`);
  let cursor = 0;
  const rows = pending.flatMap((item, index) => {
    const count = counts[index];
    const d = item.design;
    return freeSlots.slice(cursor, cursor += count).map((slot) => ({
      ...slot, strand: d.strand, subStrand: d.subStrand,
      outcomes: outcomeText(d.outcomes), experiences: experienceText(d.experiences), inquiry: d.inquiry.join("\n"),
      resources: d.resources.join(", "), assessment: d.assessment.join(", "), remarks: "",
    }));
  });
  let saveResult = { created: 0, skipped: 0, repaired: 0 };
  if (input.save) {
    const access = { role: "admin", tenant: { id: tenantId }, staff: null, streams: null };
    const response = await h.saveSchemeBulk(env, access, { name: "Mobile API" }, {
      stream: input.stream, subjectId: input.subjectId, term: input.term, rows, calendar: input.calendar,
    });
    if (!response.ok) return response;
    saveResult = await response.json();
  }
  return h.json2({
    school: auth.key.school_name, stream: input.stream, grade, subjectId: input.subjectId, term: input.term,
    saved: input.save, fittedToTerm: input.fitToTerm, availableLessons: freeSlots.length,
    generatedLessons: rows.length, skippedExisting, unmatchedSelections: unmatched,
    ...saveResult, rows: rows.map((row, index) => ({ id: input.save ? saveResult.ids?.[index] || "" : "", ...row })),
  }, { status: input.save ? 201 : 200 });
}

// Session-authenticated mobile generation. Authorization and service/stream
// grants are checked by worker.server.js before this shared allocation logic.
export async function handleTeacherSchemeGenerate(body, env, access, user, h) {
  const parsed = generateSchema.extend({ save: z.boolean().default(true) }).safeParse(body);
  const invalid = validationError(parsed, h);
  if (invalid) return invalid;
  const input = parsed.data;
  if (!input.save) return h.err(400, "VALIDATION", "Generated schemes must be saved");
  if (access.role === "teacher" && !access.streams.includes(input.stream)) {
    return h.err(403, "OUT_OF_SCOPE", "You can only write schemes for your assigned classes");
  }
  const grade = gradeOf(input.stream);
  if (!grade) return h.err(400, "VALIDATION", "The class must be PP1, PP2, or Grade 1–9");
  const designs = await curriculumFor(env, access.tenant.id, grade, input.subjectId, h);
  if (!designs.length) return h.err(404, "NO_CURRICULUM", "No curriculum content is available for this grade and learning area");
  const byKey = new Map(designs.map((design) => [designKey(design), design]));
  const unmatched = [];
  const selected = applyStartFrom(input.selections, input.startFromSubStrand).flatMap((selection) => {
    const design = byKey.get(designKey(selection));
    if (!design) { unmatched.push({ strand: selection.strand, subStrand: selection.subStrand }); return []; }
    return [{ design, requestedLessons: selection.lessons || null }];
  });
  if (!selected.length) return h.err(404, "NO_MATCHING_STRANDS", "None of the selected strands match the curriculum");

  const existing = await env.DB.prepare(
    "SELECT id, week, lesson, strand, sub_strand, outcomes, experiences, inquiry FROM scheme_rows WHERE tenant_id = ? AND stream = ? AND subject_id = ? AND term = ?"
  ).bind(access.tenant.id, input.stream, input.subjectId, input.term).all();
  const existingByKey = new Map();
  for (const row of existing.results || []) {
    const key = designKey({ strand: row.strand, subStrand: row.sub_strand });
    if (!existingByKey.has(key)) existingByKey.set(key, []);
    existingByKey.get(key).push(row);
  }
  const pending = selected.filter(({ design }) => !(existingByKey.get(designKey(design)) || [])
    .some((row) => String(row.outcomes || "").trim() || String(row.experiences || "").trim()));
  const skippedExisting = selected.length - pending.length;
  if (!pending.length) {
    return h.json2({
      stream: input.stream, grade, subjectId: input.subjectId, term: input.term,
      saved: true, fittedToTerm: input.fitToTerm, generatedLessons: 0,
      skippedExisting, unmatchedSelections: unmatched,
      created: 0, skipped: skippedExisting, repaired: 0, syncedIds: [], rows: [], generatedRows: [],
      alreadyPresent: true,
    });
  }

  const repairs = [];
  const additions = [];
  for (const item of pending) {
    const d = item.design;
    const data = {
      strand: d.strand, subStrand: d.subStrand,
      outcomes: outcomeText(d.outcomes), experiences: experienceText(d.experiences),
      inquiry: d.inquiry.join("\n"), resources: d.resources.join(", "),
      assessment: d.assessment.join(", "), remarks: "",
    };
    const blanks = (existingByKey.get(designKey(d)) || []).filter((row) =>
      !String(row.outcomes || "").trim() && !String(row.experiences || "").trim() && !String(row.inquiry || "").trim());
    if (blanks.length) {
      repairs.push({ week: Number(blanks[0].week), lesson: Number(blanks[0].lesson) || 1, ...data });
    } else {
      additions.push({ ...item, data });
    }
  }
  const freeSlots = teachingSlots(input.calendar, (existing.results || []).map((row) => ({
    week: Number(row.week), lesson: Number(row.lesson) || 1,
  })));
  const requested = additions.map(({ design, requestedLessons }) => requestedLessons || design.suggestedLessons);
  const counts = input.fitToTerm ? fitLessonCounts(requested, freeSlots.length) : requested;
  if (!counts) return h.err(422, "TERM_TOO_SHORT", `At least ${additions.length} free lessons are needed for the selected sub-strands`);
  const required = counts.reduce((sum, count) => sum + count, 0);
  if (required > freeSlots.length) return h.err(422, "TERM_OVERFLOW", `${required} lessons were requested but only ${freeSlots.length} free teaching slots remain`);
  let cursor = 0;
  const rows = additions.flatMap((item, index) => freeSlots.slice(cursor, cursor += counts[index]).map((slot) => ({
    ...slot, ...item.data,
  })));
  rows.push(...examRowsFor(input.calendar, (existing.results || []).map((r) => ({ week: Number(r.week), lesson: Number(r.lesson) || 1 }))));
  rows.sort((a, b) => a.week - b.week || a.lesson - b.lesson);
  const response = await h.saveSchemeBulk(env, access, user, {
    stream: input.stream, subjectId: input.subjectId, term: input.term,
    rows, repairRows: repairs, calendar: input.calendar,
  });
  if (!response.ok) return response;
  const saved = await response.json();
  return h.json2({
    stream: input.stream, grade, subjectId: input.subjectId, term: input.term,
    saved: true, fittedToTerm: input.fitToTerm, availableLessons: freeSlots.length,
    generatedLessons: rows.length, skippedExisting, unmatchedSelections: unmatched,
    ...saved,
    rows: rows.map((row, index) => ({ id: saved.ids?.[index] || "", ...row })),
    generatedRows: rows.map((row, index) => ({ id: saved.ids?.[index] || "", ...row })),
  }, { status: saved.created ? 201 : 200 });
}

export async function handleIntegrationKeys(path, method, body, env, access, h) {
  if (path !== KEY_PATH) return null;
  if (access.role !== "admin") return h.err(403, "FORBIDDEN", "Administrator access required");
  if (method === "GET") {
    const result = await env.DB.prepare(
      `SELECT id, name, key_prefix, created_at, last_used_at, revoked_at FROM mobile_api_keys
        WHERE tenant_id = ? ORDER BY created_at DESC`
    ).bind(access.tenant.id).all();
    return h.json2({ keys: result.results.map((row) => ({
      id: row.id, name: row.name, prefix: row.key_prefix, createdAt: row.created_at,
      lastUsedAt: row.last_used_at, revokedAt: row.revoked_at,
    })) });
  }
  if (method === "POST") {
    const parsed = keySchema.safeParse(body);
    const invalid = validationError(parsed, h);
    if (invalid) return invalid;
    const token = `etk_${[...crypto.getRandomValues(new Uint8Array(32))].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
    const id = `key_${h.uuid()}`;
    await env.DB.prepare(
      "INSERT INTO mobile_api_keys (id, tenant_id, name, key_prefix, token_hash) VALUES (?, ?, ?, ?, ?)"
    ).bind(id, access.tenant.id, parsed.data.name, token.slice(0, 12), await h.sha256Hex(token)).run();
    return h.json2({ id, name: parsed.data.name, key: token, message: "Copy this key now. It cannot be shown again." }, { status: 201 });
  }
  if (method === "DELETE") {
    const id = String(body.id || "");
    if (!id) return h.err(400, "VALIDATION", "Key id is required");
    await env.DB.prepare("UPDATE mobile_api_keys SET revoked_at = datetime('now') WHERE id = ? AND tenant_id = ? AND revoked_at = ''")
      .bind(id, access.tenant.id).run();
    return h.json2({ ok: true });
  }
  return h.err(405, "METHOD", "Method not allowed");
}
