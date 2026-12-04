# ElimuTrack CBC/CBE implementation research report

**Date:** 5 December 2026  
**Scope:** Comparison of the current web repository (`/home/ubuntu/project-implementation`) and Android repository (`/home/ubuntu/cbc-moble-app`) against verified Kenyan CBC/CBE requirements and implementation findings.

## Executive summary

ElimuTrack is currently best described as a **CBC-aware school ERP prototype** rather than a complete CBC/CBE operating system. The web repository has the stronger foundation: learner enrolment, classes/streams, attendance, marks, observations, report cards, lesson plans, schemes of work, timetables, records of work, progress/rubric structures, a 2,230-item KICD-derived curriculum dataset, KICD design indexes, learner UPI/NEMIS and KNEC fields, generic portfolios, and a broad set of CBC module definitions and server routes. However, several apparently present capabilities are scaffolded, generic, backend-only, or not exposed in primary navigation. The existing report card and marksbook still make a numeric subject score the central record, while competency-based assessment requires accumulated evidence of knowledge, skills, attitudes and values from multiple tools and opportunities [1][2].

The Android repository is materially behind the web repository. It supports local teacher login, class-indexed learner lists, attendance, marks, observations, lesson plans, schemes, records of work, timetable and a score-oriented report card. Its data is largely embedded Kotlin/sample data and local JSON/DataStore state. It has no authoritative learner identity model, server-backed tenancy/synchronization, structured CBA evidence, portfolio, SBA/KPSEA/KJSEA, PP1/PP2 school-readiness, SNE/IEP, parent, transfer, KEMIS/NEMIS, CSL, co-curricular, safeguarding or whole-school workflow.

The highest implementation risk is not simply missing screens. It is an incorrect **domain model**: hard-coded subjects, generic JSON records, free-text competencies/values, isolated observations and numeric marks cannot reliably generate official-style evidence records or reports. The first engineering milestone should therefore be a shared, versioned curriculum catalogue plus a unified assessment/evidence model, canonical learner identity, and report-generation pipeline. Mobile and web should then consume the same contracts through an offline-capable synchronization layer.

### Status vocabulary used in this report

- **Implemented:** functional repository capability verified in the findings; it may still need hardening or compliance work.
- **Partial / scaffolded:** code, route, model, seed data, generic CRUD, or backend capability exists, but the user workflow, domain depth, reporting, security, or official alignment is incomplete.
- **Missing:** no meaningful implementation was found in the inspected repositories.
- **Not an official integration:** an export, CSV, local calculation, or manually assisted workflow must not be described as KNEC, NEMIS or KEMIS integration without an approved interface and verification.

## 1. Terminology and product boundaries

### CBC, CBE and CBA

**CBC** means **Competency-Based Curriculum**: the curriculum framework, learning areas, outcomes, core competencies, values, pertinent and contemporary issues (PCIs), learning experiences and progression model defined by KICD. The Basic Education Curriculum Framework positions learning areas as vehicles through which competencies, values, knowledge and attitudes are developed, and identifies seven core competencies: Communication and Collaboration; Self-efficacy; Critical Thinking and Problem Solving; Creativity and Imagination; Citizenship; Digital Literacy; and Learning to Learn [3].

**CBE** is used in this report as the broader **competency-based education** operating concept: curriculum, instruction, learner support, co-curricular and community learning, inclusion, guidance, progression and reporting organized around demonstrated competencies and holistic learner development. It should not be treated as a separate Kenyan examination authority or as a replacement name for CBC.

**CBA** means **Competency-Based Assessment**, the KNEC assessment process. CBA is not synonymous with CBC. KNEC describes it as a purposeful, systematic and continuous process that gathers information from multiple sources about what a learner knows, needs to learn, has learned and can do. It is distinct from one-off examinations and should use real-world application and feedback [4].

**SBA** means **School-Based Assessment**. SBA is a recurring, grade-level formative/school assessment workflow. **KPSEA** is the end-of-Grade-6 summative assessment and **KJSEA** is the end-of-Grade-9 summative assessment; neither should be modelled as merely another generic SBA task. KNEC guidance separates the formative SBA workflow from the summative KPSEA/KJSEA cycles [5].

**KSRAT** means the **Kenya School Readiness Assessment Tool**, used separately for PP1 and PP2 progress/readiness assessment. **SNE** means Special Needs Education; **IEP** means Individualized Educational Plan; **PCI** means Pertinent and Contemporary Issue; **VbE** means Values-based Education; **CSL** means Community Service Learning; **UPI** means Unique Personal Identifier; and **KEMIS/NEMIS** refer to changing Ministry learner-information systems, not interchangeable product features.

### Education structure that ElimuTrack must represent

KICD organizes regular basic education into Early Years (PP1–PP2), Primary (Grades 1–6), Junior School (Grades 7–9) and Senior School (Grades 10–12). Senior School is organized around STEM, Social Sciences, and Arts & Sports Science pathways [6][7]. The application must represent education level, grade, stage/pathway, learning area and version rather than relying on a single flat class or subject list.

## 2. Authoritative requirement findings

### 2.1 Curriculum catalogue and learning areas

The catalogue must be versioned and source-aware.

- **PP1 and PP2:** the official designs describe seven activity-area entries: Language Activities, Mathematical Activities, Environmental Activities, Psychomotor and Creative Activities, Christian Religious Education, Islamic Religious Education and Hindu Religious Education. The designs specify integrated/thematic learning, outcomes, learning experiences, inquiry questions, competencies, values, PCIs, assessment and resources [8][9][10]. The assessment workflow should additionally represent the five KSRAT reporting activity areas where applicable: Language, Mathematical, Environmental, Psychomotor and Creative, and Religious Activities [11][12].
- **Grades 1–3:** English, Kiswahili, Mathematical Activities, Environmental Activities, Creative Activities, CRE, HRE, IRE and Indigenous Languages are listed by KICD, with language/religious availability dependent on implementation; the product must not assume all listed options apply to every learner [13].
- **Grades 4–6:** English, Kiswahili, Mathematics, Science and Technology, Agriculture, Social Studies, Creative Arts, CRE, HRE, IRE, Arabic, French, German, Indigenous Language and Mandarin are represented, with religious and language alternatives modelled as choices [14].
- **Grades 7–9:** English, Kiswahili, Mathematics, Integrated Science, Social Studies, Agriculture, Pre-Technical Studies, Creative Arts and Sports, CRE, HRE, IRE, Arabic, French, German, Indigenous Language and Mandarin are represented. Compulsory/optional rules must be explicit rather than a flat list [15].
- **Grades 10–12:** the Senior School catalogue is pathway/category based. It includes Applied Sciences, Arts & Sports, Foreign Languages, Humanities, Languages, Pure Sciences, Religious Education and Technical Studies, with subjects such as Agriculture, Computer Studies, Home Science, ICT, Fine Arts, Music and Dance, Physical Education, Sports and Recreation, Theatre and Film, Business Studies, Community Service Learning, Geography, History and Citizenship, English, Kiswahili/literature variants, Biology, Chemistry, Mathematics variants, Physics, CRE/HRE/IRE and technical subjects [6]. The catalogue appears across Grades 10–12, but ElimuTrack still needs grade, intake-year, pathway, track/category, school offering, capacity and version metadata.

The curriculum hierarchy should be: **catalogue version → education level/grade/stage/pathway → learning area/subject → strand → sub-strand → specific learning outcome → learning experience/key inquiry question/resource → competency/value/PCI links → assessment expectation**. Each record requires source document, exact source title/URL, publication/version date, effective dates, verification status and change history.

### 2.2 Competencies, values, PCIs and VbE

The seven core competencies are authoritative framework content, not arbitrary application constants [3]. National values and PCI mappings should likewise be versioned curriculum/reference content with source and verification status. A free-text `competencies`, `values` or `pcis` field is useful as an import fallback but not as the system of record.

The Ministry’s 2024 policy paper identifies VbE, Community Service Learning and Parental Empowerment and Engagement as key CBC tenets, and notes that VbE implementation has not yet reflected a whole-school approach [16]. KICD provides VbE materials for comprehensive-school teachers, heads of institution, senior-school teachers and caregivers [17]. ElimuTrack therefore needs a whole-school VbE programme involving classroom, leadership, clubs/assemblies, family and community evidence—not merely a report-card rating.

PCIs are integrated across learning areas and should be linked to grade, curriculum version, learning area, activity, evidence and outcome context [3]. The product should support approved PCI themes/examples and cross-curricular links while allowing controlled school-specific activity notes.

### 2.3 Evidence-based assessment and reporting

The authoritative assessment model is evidence-first. KNEC lists observation schedules, checklists, rating scales, questionnaires, projects, journals, oral/aural questions, learner profiles, anecdotal records, written tests, rubrics and portfolios as possible tools, and expects sufficient/current evidence, timely feedback and self, peer and teacher assessment [2][18].

Every assessment event should identify learner, school, grade/stage, learning area, strand/sub-strand/outcome, competency/value/skill/attitude, task/activity, date/period, assessor, tool, criterion, performance level or raw score where applicable, objective/narrative evidence, feedback, learner reflection, next step, attachment references, sign-off and audit history. Numeric marks can be derived where required; they must not be the only learning record.

The required Kenyan reporting artifacts are distinct:

1. **Assessment Sheet:** criterion/task-level performance information, four levels—Exceeding Expectation (4), Meeting Expectation (3), Approaching Expectation (2), Below Expectation (1)—plus strengths and improvement strategies.
2. **School Year Report:** end-of-grade report combining qualitative and quantitative learning-area information and other aspects of learning, including attendance, conduct/behaviour, competencies, values, CSL participation, strengths, gaps and improvement strategies, with appropriate signatures/acknowledgement [2][18].
3. **School Readiness Report:** PP2 transition/readiness report, separate from an ordinary School Year Report, with progress, gaps, support recommendations and transition-readiness comments [2][11][12].
4. **SNE reports:** individualized progress, transition and Learner Exit Profiles for stage-based learners, with accessibility and IEP context [19].

### 2.4 SBA, KPSEA, KJSEA and projects

KNEC develops and posts SBA tools on the CBA portal; schools may administer on paper or by e-assessment. The headteacher secures tools, assigns administration, ensures scoring/upload and maintains accountability; teachers retain evidence, track achievement and provide learner/parent feedback [5].

KJSEA eligibility requires KPSEA results plus Grade 7 and Grade 8 SBA scores in all learning areas. KJSEA reporting uses 60% KJSEA summative, 20% Grade 7–8 SBA and 20% KPSEA. Its eight sub-levels are EE1, EE2, ME1, ME2, AE1, AE2, BE1 and BE2 with the official ranges/points in the regulations; there is no single nine-subject aggregate, and pathway strength is calculated statistically [20]. ElimuTrack must not use the current web 80/60/40 score bands or Android 75/50/25 bands as an official KJSEA engine.

Project workflows require tools, windows, stages, individual/group membership, teacher assessment, evidence files, confidentiality, monitoring, completion and upload readiness. The 2026 project notice is cycle-specific; for example, it gives access windows and an August 30, 2026 upload deadline for listed Grade 9 projects and a stated late-upload penalty [21]. These details must be configuration, not permanent constants.

### 2.5 PP1, PP2 and school readiness

Early-years assessment is continuous, natural-setting observation based on progress records, not a one-off exam or marks-only workflow. KSRAT requires a performance level for each criterion plus reflection describing what the learner can do and how to support progress [11]. PP1 establishes progression readiness to PP2; PP2 establishes readiness to Grade 1. Results must not rank learners or exclude them from transition [11].

Sensitive KSRAT fields include identity, guardians, health, immunisation, nutrition, disability/special-needs indicators, wellbeing and transition comments. They require field-level access control and auditability. PP1 and PP2 need distinct configuration, observation records, criterion-level evidence, portfolio/oral/group-project support, parent input and PP2 report/handover.

### 2.6 SNE, inclusive education and stage-based assessment

KICD defines IEP-informed individualized provision and curriculum adaptation; the BECF includes education and competency assessment for learners with SNE [3]. KNEC’s Stage-Based SNE framework requires assessment informed by the IEP, adapted/modified classroom assessment, multiple evidence tools, individualized progress reports, transition reports and Learner Exit Profiles [19].

Accessible assessment must be explicit: Braille, audio, large print, Kenyan Sign Language, oral/non-verbal response, additional time, assistive devices and other accommodations should be structured options with an audit trail, not an undocumented note [4]. Stage-based progression must be modelled separately from age/grade classes.

### 2.7 CSL, clubs, games, PE and talent

CSL is experiential education addressing real community needs co-determined with community partners, followed by classroom analysis and reflection [3]. Ministry JSS guidance requires varied CSL, participation by all learners, parent/community collaboration, citizenship and environmental clubs, timetable programming and appointed/inducted patrons for clubs and societies [22]. CBA reporting includes CSL participation; group membership alone is insufficient evidence of an individual learner’s contribution [2].

Co-curricular records should cover clubs, societies, teams, games, PE, music, drama, dance, talent observations, attendance, fixtures, safety/consent, patron/coach feedback, results, awards, evidence and links to learner portfolios and future pathway guidance.

### 2.8 Senior School pathways, career guidance and placement

Senior School pathway guidance must consider learner interests, personality, abilities, aptitude, talents, aspirations, performance and teacher/parent/learner input—not a hard-coded average. Ministry guidance requires a Career Guidance Committee, timetable-based guidance, needs-based sessions, parent collaboration, approved experts and job-shadowing/career experiences [7][22].

The verified placement materials describe pathway, three-subject-combination and 12-school choice workflows, including boarding/day and geographic structures [23]. The December 2025 Ministry update describes automated placement using choices, performance, equity and capacity and a seven-day review window [24]. These are cycle-specific official operations and should be represented as versioned, imported/recorded outcomes, not reinvented as an internal automated placement algorithm.

Recommendations must be transparent guidance: show evidence, formula/version, missing data and limitations; never overwrite learner/parent choice or claim to place a learner.

### 2.9 Parent engagement, identity, transfers and KEMIS/NEMIS

KICD treats parent engagement as a shared responsibility: supporting learning, engaging teachers, monitoring growth, identifying talent/disability, participating in school activities and resolving concerns [25][26]. The product needs two-way engagement and acknowledgement, not only a one-time message.

KNEC describes longitudinal identity from Grade 3 onward using a UPI, which may be a NEMIS number or KNEC assessment number, intended to follow the learner through Grade 12 [4]. Parent access is keyed to a verified assessment number and should be read-only by default [27]. Transfers require assessment-number lookup, a request to the previous school, acceptance/decline and formal release/acceptance documentation [28].

KEMIS is a changing government target. The Ministry’s May 2025 announcement says KEMIS is intended to replace NEMIS, consolidate registers, support parent mobile access, improve privacy/security and use a unique personal number linked with civil registration [29]. The current `/api/kemis.csv` is therefore an internal snapshot export, not verified KEMIS synchronization. Build versioned import/export, validation, provenance and reconciliation; do not claim a live API.

### 2.10 Safeguarding, welfare and whole-school governance

Safeguarding must be separate from ordinary discipline. Ministry re-entry guidance covers confidentiality, child-friendly disclosure, psychosocial/health/legal referrals, counselling, follow-up, re-entry/dropout data and support across GBV, mental health, disability, substance abuse, child labour/trafficking and emergencies [30]. School-safety guidance requires learner accountability, security/duty coverage, grievance channels, guidance/counselling, incident reporting and structured investigation/escalation [31]. Registration standards add health, sanitation, water, accessibility, facilities and inspection expectations [32].

ElimuTrack needs restricted case management, welfare risk/intervention records, referrals, follow-ups, consent/exception rationale, severity/status, designated case owners and immutable audit history. Ordinary teachers should not automatically see health, SNE, discipline or safeguarding details.

## 3. Current repository comparison

### 3.1 Web: `/home/ubuntu/project-implementation`

**Implemented foundation:** learner/stream/attendance/marks/report-card records; lesson plans, schemes, records of work, timetables and progress notes; KICD-derived curriculum data with about 2,230 items; KICD design indexes; strand/sub-strand/outcome/experience/inquiry/competency/value/PCI fields in curriculum records; learner-linked competency/value rating capability; four-level rubric infrastructure; generic portfolio upload with signed access; NEMIS/UPI and KNEC fields; parent-link APIs and a parent view; generic CBC records; CSV-style SBA and KEMIS exports; broad module definitions.

**Partial/scaffolded:** the active curriculum arrays are hard-coded to six primary subjects and nine JSS subjects through Grade 9; PP1/PP2 data exists but not as a complete readiness workflow; competency/value capture is term-level and evidence-light; observations are free text; the generic `cbc_records` JSON container is not a typed evidence model; report card is school-designed and score-oriented; portfolios are not linked to criteria/outcomes; SBA is CRUD plus generic CSV; CSL, clubs, SNE/IEP, senior pathways, health/discipline/feeding and other modules are generic forms/routes; parent and KEMIS routes lack complete UI/workflows; CBC pages/routes are not consistently exposed in main navigation. The existing gap report explicitly classifies many of these as incomplete [33].

**Missing:** complete PP1–Grade 12 catalogue and pathway/track model; full KICD option rules; unified assessment events/evidence; official-style Assessment Sheet, School Year Report and PP2 School Readiness Report; KJSEA eligibility/computation/project lifecycle; structured VbE/PCI; functional IEP/stage-based SNE; CSL lifecycle; co-curricular/talent; career guidance and placement operations; transfer state machine; verified KEMIS/KNEC integration; restricted safeguarding/welfare case management; complete audit/retention/consent controls; robust offline synchronization.

### 3.2 Android: `/home/ubuntu/cbc-moble-app`

**Implemented foundation:** local teacher-facing login and navigation; class/learner roster; attendance; marks; lesson plans; schemes; records of work; timetable; observations; report/comments; bundled PP1/PP2 and Grade 1–9 class names; bundled curriculum/lesson-plan seed data.

**Partial/scaffolded:** curriculum entries include strand/outcome/experience/competency/value/PCI strings but are static and mainly used to prefill planning; observations are learner/date/free-text notes; reports derive from six generic subjects, attendance and comments; performance bands are score thresholds; persistence is local DataStore/JSON and not authoritative server state.

**Missing:** authoritative catalogue and versioning; official subject/options/pathways through Grade 12; structured CBA evidence/portfolio/rubrics; PP/KSRAT; SBA/KPSEA/KJSEA/projects; UPI/KNEC identity; SNE/IEP/accessibility; CSL; clubs/games/PE/talent; senior pathways/career guidance/placement; parent mode; transfers; KEMIS/NEMIS; server synchronization/conflict resolution; safeguarding/welfare/governance; audit, consent and sensitive-data controls.

### 3.3 Cross-platform parity assessment

| Capability | Web | Android | Required direction |
|---|---|---|---|
| Curriculum planning | Substantial data/planning foundation; catalogue incomplete | Static bundled planning seed | Shared versioned catalogue API/cache |
| Classes/learners | Better roster and identifiers, still incomplete | Local class-indexed names | Canonical learner identity and tenancy |
| Attendance | Present, but limited exception workflow | Present/absent only | Shared attendance event and risk model |
| Marks | Present; score-derived bands | Present; local score-derived bands | Marks become derived view over evidence |
| Competencies/values | Partial term ratings/evidence display | Free-text planning fields only | Shared evidence/indicator model |
| Portfolio | Generic upload scaffold | Missing | Offline attachment queue and criterion linkage |
| SBA/KPSEA/KJSEA | Generic SBA/CSV scaffold | Missing | Cycle-specific domain model and human-reconciled export |
| PP1/PP2 | Simplified scaffold | Generic observation/report | KSRAT and readiness workflow |
| SNE/IEP | Small generic record | Missing | IEP, stage, accommodation and restricted access |
| CSL/co-curricular | Generic forms | Missing | Domain workflows, participation and evidence |
| Pathways/placement | Basic score recommendation and generic record | Missing | Guidance, preference, imported placement and review |
| Parent | Backend token/view capability, no full UI | Missing | Verified guardian access and acknowledgement |
| Identity/transfers/KEMIS | Thin IDs and CSV export | Missing | Versioned interoperability and transfer lifecycle |
| Safeguarding/welfare | Generic health/discipline definitions | Missing | Protected case-management and escalation |
| Offline/sync/audit | Not demonstrated end to end | Local only, no sync | Shared outbox, conflict and immutable audit |

## 4. Proposed target data model

The target model should be relational or strongly typed at the domain boundary. Generic JSON may remain as an extension field, but must not be the authoritative representation of assessment, identity, safeguarding or interoperability.

### 4.1 Foundation entities

- `institution`, `campus`, `academic_year`, `term`, `class_group`, `stream`, `staff_user`, `role`, `permission_scope`.
- `learner`: immutable internal ID, registered name, DOB/sex where legally and operationally required, admission number, current grade/stage/pathway, current institution, status.
- `learner_identifier`: identifier type (`nemis_upi`, `knec_assessment_number`, admission number, future KEMIS personal number), value, issuing authority, valid-from/to, verification state, source and audit history.
- `learner_enrolment_history`: institution, grade/stage, stream, dates, entry/exit reason, transfer reference and linked reports.
- `guardian_relationship`: learner, guardian, relationship/authority, verified channels, consent, revocation, preferred language/channel and emergency flag.

### 4.2 Curriculum and reference content

- `curriculum_version`: authority, title, URL, publication date, effective dates, verification state, import batch and change notes.
- `education_level`, `grade`, `stage`, `pathway`, `track`, `subject_category`, `learning_area`.
- `curriculum_offering`: exact name, level/grade/stage, pathway/track/category, compulsory/optional, language/accessibility variant, availability rules.
- `strand`, `sub_strand`, `specific_learning_outcome`, `learning_experience`, `inquiry_question`, `resource`, `assessment_expectation`.
- `competency`, `competency_indicator`, `value`, `pci_theme`, `approved_mapping`, each with version/source/provenance.
- `catalogue_change`, `validation_issue`, `activation_approval`, and cached mobile package metadata.

### 4.3 Assessment and evidence

- `assessment_cycle`: type (classroom, PP/KSRAT, SBA, KPSEA, KJSEA, project, SNE stage), year, rules version, window, deadline and status.
- `assessment_template`: grade/stage/learning-area/outcome/tool type, criteria, rubric levels, accessibility variants and source.
- `assessment_event`: learner, cycle/template, task/activity, date/period, assessor, class, learning-area/outcome, competency/value/PCI links, mode and status.
- `assessment_result`: criterion, level (EE/ME/AE/BE or official cycle-specific level), raw score where applicable, absent status, narrative evidence, strengths, feedback, next step, intervention and reassessment link.
- `evidence_item`: artifact type, file/link, author/device, timestamp, consent/access, hash/version, retention, criterion/outcome link.
- `reflection`: learner/peer/teacher/guardian author, content, date and link to event.
- `moderation_signoff`, `report_issue`, `report_version`, `report_acknowledgement`, `audit_event`.

### 4.4 PP, SNE and support

- `krsat_record`, `krsat_criterion_result`, `readiness_report`, `transition_recommendation`, with non-ranking/non-exclusion flag.
- `sne_profile`, `communication_profile`, `assistive_device`, `accommodation`, `adapted_outcome`.
- `iep`, `iep_goal`, `iep_objective`, `support_team`, `review_meeting`, `stage_progression`, `transition_report`, `learner_exit_profile`.
- `intervention_plan`, `referral`, `follow_up`, `parent_acknowledgement`.

### 4.5 SBA, projects, pathways and co-curricular

- `assessment_registration`, `eligibility_check`, `candidate_entry`, `knec_tool_version`, `submission_batch`, `submission_row`, `receipt`, `reconciliation_issue`.
- `project`, `project_stage`, `project_membership`, `project_evidence`, `project_rubric`, `project_monitoring`.
- `career_guidance_session`, `interest_talent_profile`, `aspiration`, `job_shadowing`, `parent_preference`, `pathway_recommendation` with formula/version/explanation.
- `school_offering`, `capacity_snapshot`, `school_preference`, `placement_result`, `review_request`, `replacement_request`.
- `club`, `team`, `activity_event`, `membership`, `attendance_event`, `fixture`, `result`, `award`, `talent_observation`, `patron_report`.
- `csl_project`, `community_partner`, `need_assessment`, `risk_assessment`, `participation`, `reflection`, `partner_feedback`, `outcome_review`.

### 4.6 Whole-school governance and safeguarding

- `safeguarding_case`, `disclosure`, `risk_assessment`, `protection_action`, `referral`, `consent_exception`, `case_follow_up`, `case_closure`, `restricted_audit_event`.
- `welfare_signal`, `attendance_exception`, `re_entry_case`, `counselling_session`, `health_visit`, `nutrition_record`, `grievance`, `incident`, `safety_inspection`, `duty_check`, `facility_check`, `resource_inventory`, `feeding_record`, `capitation_record`.

All sensitive entities require field-level visibility, role/tenant scope, encryption where appropriate, retention rules, export controls and immutable audit events.

## 5. Cross-platform architecture

### 5.1 Shared contract and service boundaries

Use a shared domain contract (OpenAPI/JSON Schema or equivalent) generated from the authoritative server model. Web and Android should consume the same IDs, enumerations, rubric versions, report definitions and validation rules. Do not duplicate subject arrays, performance thresholds or pathway rules in TypeScript and Kotlin.

Recommended service boundaries:

1. **Identity and tenancy:** institution, users, roles, learners, guardians, identifiers and enrolment history.
2. **Curriculum registry:** versioned KICD catalogue, mappings, source provenance and mobile packages.
3. **Learning and assessment:** planning, events, evidence, rubrics, portfolios, interventions and reports.
4. **National-cycle adapter:** KNEC cycle configurations, imports/exports, validation and reconciliation; human-in-the-loop unless an official interface is confirmed.
5. **Progression and guidance:** SNE stage, PP readiness, Senior School guidance, preferences and placement records.
6. **Whole-school operations:** VbE/PCI, CSL, clubs, welfare, safeguarding, resources and governance.
7. **Notifications and parent access:** verified guardian relationships, reports, acknowledgement and messages.

### 5.2 Offline-first Android

The Android application should use a local database with an append-oriented sync outbox. Every mutation receives a client ID, server ID when synchronized, author, device, timestamp and schema version. Attachments are encrypted locally, queued separately and linked to evidence items. Sync must support retry, resumable upload, conflict states, server-authoritative locking for issued reports and sensitive cases, and a visible error/reconciliation queue.

Offline operation must not mean ungoverned local authority. A teacher may capture evidence offline; issuance, restricted case closure, official export and placement submission require server-side authorization and audit. The app should cache only the learner/class scope permitted for the signed-in user.

### 5.3 Web workflows

The web application should expose domain modules in navigation only after permissions and lifecycle states exist. Generic `CbcModule` forms can remain as an admin extension mechanism, but mandatory workflows need typed screens, validation, filters, bulk capture, evidence linkage, report preview, sign-off and correction history.

### 5.4 Integration posture

KNEC CBA Portal, NEMIS and KEMIS should be treated as **external systems with versioned adapters**, not assumed APIs. Until official technical documentation, credentials, endpoint ownership, data-processing authority and test certification are available, ElimuTrack should provide controlled import/export templates, dry-run validation, upload instructions, receipts entered by authorized staff and reconciliation reports. Marketing and UI language must say “KNEC-compatible export” or “school-managed submission workflow,” not “KNEC integration.”

## 6. Prioritized roadmap

### P0 — Foundation and correctness

P0 is a prerequisite for all later phases.

1. Replace hard-coded subject arrays with a versioned PP1–Grade 12 plus SNE catalogue and exact source provenance.
2. Model grade/stage/pathway/track, compulsory/optional offerings, language and accessibility variants, religious/language alternatives and school offerings.
3. Introduce canonical learner identity, UPI/KNEC assessment number, enrolment history, academic-year rollover and audit events.
4. Implement the typed assessment-event/evidence model with tools, criteria, levels, feedback, reflection, interventions, attachments and sign-off.
5. Build report definitions and generation for Assessment Sheet, School Year Report and PP2 School Readiness Report; add correction/version locking.
6. Convert competencies, values and PCIs from constants/free text into versioned reference catalogues and structured mappings.
7. Establish web/mobile API contracts, permissions, tenancy, offline outbox, attachment security, audit and conflict handling.
8. Add migration tests that preserve existing marks, reports, curriculum records and learner identifiers without treating old score bands as official KNEC results.

**P0 exit condition:** a teacher can select an authoritative curriculum outcome, capture evidence for a learner, attach feedback/reflection, and produce a traceable report in web and Android using the same IDs and rubric definitions.

### P1 — Mandatory learner workflows

1. Expose and complete teacher evidence, portfolio and intervention workflows.
2. Implement PP1/PP2 KSRAT-style observation, progress records, separate reports, parent acknowledgement and Grade 1 handover.
3. Implement Grade 3–8/other applicable SBA cycles as configuration-driven workflows, including task/tool versions, deadlines, evidence, validation and school-managed exports.
4. Implement distinct KPSEA Grade 6 and KJSEA Grade 9 records, eligibility, project workflows, official cycle-specific results and reports; do not conflate them with SBA.
5. Implement SNE learner profile, IEP, stage progression, accessible assessment and individualized reports.
6. Implement learner/parent/teacher feedback, self/peer reflection and report acknowledgement.
7. Implement transfer-ready identity history and school-year rollover.

**P1 exit condition:** a school can maintain evidence-backed learner records and issue the applicable annual/readiness/individualized reports without relying on isolated notes or score-only bands.

### P2 — Whole-school CBC workflows

1. Implement VbE coordination, values activities, assemblies, citizenship/environmental activity and PCI planning/reporting.
2. Implement CSL lifecycle with partner, need, risk, consent, participation, evidence, reflection and outcome review.
3. Implement clubs, games, PE, sports, music, drama, talent, fixtures, safety/consent and patron reports.
4. Implement career guidance, learner interests/talents/aspirations, transparent pathway guidance, parent preferences and Grade 9 choice capture.
5. Implement Senior School catalogue, school offerings, 12-school preference records, imported placement results, joining/reporting and review/replacement workflow.
6. Implement guardian portal/mobile view, report delivery, acknowledgement, feedback and controlled messaging.
7. Implement KEMIS/NEMIS/KNEC versioned export/import and reconciliation once schemas and authority are confirmed.

**P2 exit condition:** the school can operate CBC beyond classroom marks, with whole-school, family, community, co-curricular and progression evidence visible in appropriate reports.

### P3 — Governance, welfare and institutional maturity

1. Implement restricted safeguarding cases, child-friendly disclosure, referrals, follow-up, closure and escalation.
2. Implement attendance-risk, re-entry, health, nutrition, counselling, disability support and emergency workflows.
3. Implement grievance, safety/security, duty coverage, incident and facility/sanitation/water registers.
4. Implement textbook/resource, feeding and capitation workflows with approvals and supporting evidence.
5. Add headteacher/curriculum dashboards for curriculum coverage, evidence completeness, overdue interventions, unresolved cases and report acknowledgements.
6. Add retention, consent, privacy, export and deletion policies; conduct threat modelling and independent safeguarding/security review.
7. Bound teacher professional evidence/TPAD reporting as a school portfolio unless current TSC forms and workflows are officially adopted.

**P3 exit condition:** ElimuTrack supports accountable, privacy-preserving whole-school operations without exposing sensitive welfare or safeguarding data through ordinary academic screens.

## 7. Acceptance criteria

### Curriculum and catalogue

- PP1, PP2, Grades 1–3, 4–6, 7–9 and 10–12 can be selected from versioned catalogue records with exact names and source URLs.
- Senior School pathways, categories, subjects, school offerings, intake year and capacity are separate entities.
- Compulsory/optional rules and religious/language/accessibility variants prevent invalid subject selection.
- Every curriculum-linked plan, evidence event, report and export stores catalogue version and source provenance.
- Catalogue import validates duplicates, missing hierarchy links, stale versions and unsupported claims before activation.

### Evidence and reporting

- A teacher can capture an observation, checklist, rubric, project, journal, oral/aural, test, anecdotal, profile or portfolio event with learner, outcome, criterion, date, assessor, evidence, feedback, reflection and next step.
- A single learner can have multiple current evidence items for the same outcome; the system preserves history rather than overwriting the latest note.
- EE/ME/AE/BE is recorded as a criterion-level judgement with rationale; it is never silently derived from a numeric mark.
- Assessment Sheet, School Year Report and PP2 School Readiness Report are distinct templates, versioned and lockable after issue.
- Reports include qualitative and quantitative information, strengths, gaps, improvement strategies and appropriate signatures/acknowledgement.
- Parent, learner, teacher and leadership views expose only permitted fields and show report/evidence status.

### Assessment cycles

- KPSEA, KJSEA, SBA and projects have different types, rules, windows, tools, deadlines, roles and statuses.
- KJSEA eligibility validates KPSEA plus Grade 7/8 SBA completeness before registration.
- KJSEA calculations use the configured official cycle rules, preserve subject-level results, expose the source weights and do not produce an unapproved nine-subject aggregate.
- Project records contain stage, assessor, evidence inventory, monitoring, sign-off and upload readiness.
- Exports are labelled as school-managed/KNEC-compatible until an approved integration is verified; upload receipts and reconciliation errors are stored.

### PP and SNE

- PP1 and PP2 are separate progress/readiness processes with criterion-level performance and reflection.
- PP2 report states support/readiness purpose and non-ranking/non-exclusion safeguard.
- Health, nutrition, disability and wellbeing fields are restricted and audited.
- SNE records support IEP goals, adapted outcomes, accessibility mode, stage progression, transition and exit reports.
- Braille, audio, large print, KSL, oral/non-verbal and timing accommodations can be selected and audited per learner/task.

### Web/mobile parity

- The same curriculum IDs, learner IDs, assessment events, rubric versions and report statuses work in web and Android.
- Android can capture evidence and attachments offline, queue synchronization, show conflicts and preserve author/device timestamps.
- Web can review, moderate, issue, correct and export offline-captured records.
- Local-only Android records cannot be presented as authoritative until synchronized and accepted by the server.

### Parent, identity and governance

- Guardian access requires verified relationship/consent and is revocable, expiring and audited.
- Transfers have requested/released/accepted/declined/escalated/completed states and preserve identity/report history.
- KEMIS/NEMIS exports include schema version, validation results, provenance and reconciliation status.
- Safeguarding cases are separate, restricted, auditable and support disclosure, protection action, referral, follow-up and closure.
- Sensitive fields are masked from ordinary teacher, parent and admin views unless role and need-to-know allow access.

## 8. Risks and claims requiring official confirmation

1. **KICD catalogue version drift.** Published pages and designs may change. Confirm the active official catalogue, naming, alternatives, language variants, accessibility variants and Senior School track/combination rules before activating a production version.
2. **KNEC cycle changes.** SBA schedules, tools, score mappings, project windows, late rules, eligibility and report formats are cycle-specific. Store notices and regulations by year; do not hard-code 2026 values.
3. **KNEC portal integration/API.** The findings verify a portal and operational workflow, not a public ElimuTrack API. Confirm whether any approved API, credentials, security review, upload format and partner authorization exist before using “integration.”
4. **KEMIS API and identifier.** The Ministry announcement describes direction and intended capabilities, not a verified public interchange contract. Confirm endpoint, schema, authentication, legal basis, unique-number availability and NEMIS coexistence before claiming synchronization.
5. **NEMIS/UPI/KNEC assessment-number semantics.** Preserve both identifiers and verification source. Do not merge or overwrite them based on a local assumption.
6. **Placement rules and timelines.** The 12-choice structure, capacity factors, seven-day review window and one-time replacement details are official-cycle statements and may be amended. Import or configure them per placement cycle.
7. **KSRAT structure and sensitive fields.** Confirm the current official PP1/PP2 tool edition, activity-area mapping, retention requirements, parent handover process and permitted digital reproduction before presenting a report as an official KSRAT output.
8. **SNE assessment and data protection.** Confirm current stage definitions, assessment instruments, accessible formats, evidence requirements, consent and retention obligations with KNEC/MoE and applicable privacy counsel.
9. **School Year Report signatures and format.** The product may generate a school report aligned to official requirements, but should not claim to reproduce an official form unless the current template and approval are confirmed.
10. **VbE and PCI taxonomies.** Framework and resource materials establish direction, but a complete machine-readable national taxonomy and mapping may not exist. Mark mappings as verified, school-curated or pending confirmation.
11. **Safeguarding escalation.** Product workflows must not imply that software replaces statutory child-protection, health, police, county or education-authority action. Confirm referral destinations, notification exceptions and retention obligations.
12. **TPAD boundaries.** A teacher evidence summary is not TPAD. Confirm current TSC requirements before implementing or marketing a TPAD replacement.
13. **Data protection and hosting.** Confirm Kenyan data-protection, child-data, cross-border hosting, encryption, breach response, deletion and subcontractor requirements before production use.
14. **Offline authority and correction.** Define which records may be edited offline, which require server lock/sign-off, and how conflicts are resolved without losing the audit trail.
15. **Automated recommendations.** Pathway guidance must remain explainable decision support. Do not make automated placement, exclusion, ranking or school-readiness decisions.

## 9. Recommended first release definition

The first release should not attempt every visible module. It should deliver a trustworthy vertical slice:

1. Versioned PP1–Grade 9 catalogue with a clean extensibility path to Grades 10–12 and SNE.
2. Canonical learner identity and academic-year/term history.
3. Typed assessment events and evidence with offline Android capture and web review.
4. Competency/value/PCI reference content and linked evidence.
5. Assessment Sheet, School Year Report and PP2 School Readiness Report prototypes with sign-off/correction audit.
6. Controlled KNEC-compatible export and reconciliation—not claimed live integration.
7. Guardian report delivery/acknowledgement with restricted data.
8. Privacy, permission, retention and audit controls from the first production migration.

This sequence turns existing web planning and Android capture assets into a coherent evidence system, rather than adding more disconnected CRUD modules.

## References

[1]: https://www.knec.ac.ke/wp-content/uploads/2021/10/UNDERSTANDING-THE-COMPETENCY-BASED-ASSESSMENT-CBA-pdf.pdf "KNEC: Understanding the Competency Based Assessment"
[2]: https://www.knec.ac.ke/wp-content/uploads/2021/06/CBA-Age-Based-Regular-Framework.pdf "KNEC Competency Based Assessment Framework: Age-Based Regular Pathway"
[3]: https://kicd.ac.ke/wp-content/uploads/2017/10/CURRICULUMFRAMEWORK.pdf "Basic Education Curriculum Framework: Nurturing Every Learner’s Potential"
[4]: https://www.knec.ac.ke/wp-content/uploads/2021/10/UNDERSTANDING-THE-COMPETENCY-BASED-ASSESSMENT-CBA-pdf.pdf "Understanding the Competency Based Assessment, Kenya National Examinations Council"
[5]: https://www.knec.ac.ke/wp-content/uploads/2026/02/KPSEA-KJSEA-USER-GUIDE-1.pdf "KNEC User Guide on Management and Administration of KPSEA and KJSEA, 1st Edition 2025"
[6]: https://kicd.ac.ke/cbc-materials/curriculum-designs/senior-school-designs/ "KICD Senior School Designs"
[7]: https://kicd.ac.ke/wp-content/uploads/2017/10/CURRICULUMFRAMEWORK.pdf "Basic Education Curriculum Framework, KICD"
[8]: https://kicd.ac.ke/wp-content/uploads/2018/02/PP-1-Curriculum-Designs-Dec-2017C-1-min.pdf "KICD PP1 Curriculum Designs"
[9]: https://kicd.ac.ke/wp-content/uploads/2018/02/PP-2-Curriculum-Designs-Dec-2017E-min.pdf "KICD PP2 Curriculum Designs"
[10]: https://kicd.ac.ke/cbc-materials/pre-primary/ "KICD Pre-Primary Curriculum Designs landing page"
[11]: https://www.education.go.ke/sites/default/files/2022-12/Pre%20Primary%201.pdf "Kenya School Readiness Assessment Tool (KSRAT), PP1 & PP2"
[12]: https://www.education.go.ke/sites/default/files/2022-12/Assessors%20guide.pdf "Kenya School Readiness Assessors Guide"
[13]: https://kicd.ac.ke/cbc-materials/lower-primary/ "KICD Lower Primary Curriculum Designs"
[14]: https://kicd.ac.ke/cbc-materials/curriculum-designs/upper-primary-designs/ "KICD Upper Primary Curriculum Designs"
[15]: https://kicd.ac.ke/cbc-materials/curriculum-designs/junior-school-designs/ "KICD Junior School Designs"
[16]: https://www.education.go.ke/sites/default/files/BILLS/Sessional%20Paper_2802024.pdf "Sessional Paper No. 2 of 2024 on the National Policy on Education, Training and Research"
[17]: https://kicd.ac.ke/cbc-materials/values-based-education-materials/ "Values-based Education Materials, Kenya Institute of Curriculum Development"
[18]: https://www.knec.ac.ke/wp-content/uploads/2021/06/CBA-Age-Based-Regular-Training-Manual.pdf "KNEC Training Manual for Competency Based Assessment: Early Years Education Age Based Pathway"
[19]: https://www.knec.ac.ke/wp-content/uploads/2021/06/CBA-Stage-Based-SNE-Framework.pdf "KNEC Competency Based Assessment Framework: Stage-Based SNE Pathway"
[20]: https://www.knec.ac.ke/wp-content/uploads/2026/02/KJSEA-REGULATIONS.pdf "KJSEA Regulations, Kenya National Examinations Council"
[21]: https://www.knec.ac.ke/wp-content/uploads/2026/04/Guidelines-and-Schedule-for-Grade-9-KJSEA-Projects.pdf "KNEC Administration of the Year 2026 KJSEA Projects"
[22]: https://www.education.go.ke/sites/default/files/2023-01/Guidelines%20for%20Implementation%20of%20Junior%20Secondary%20Education%2017th%20Jan-compressed.pdf "Guidelines for Implementation of Junior Secondary Education, Ministry of Education"
[23]: https://nac.knec.ac.ke/wp-content/uploads/2025/04/Presentation_Sugut.pdf "On Selection and Placement of Learners to Senior School (SS) Guidelines"
[24]: https://www.education.go.ke/sites/default/files/PS%20BITOK%20-%20STATUS%20OF%20THE%20ONGOING%20PLACEMENT%20OF%20GRADE%20NINE%20LEARNERS%20(1).pdf "Status of the Ongoing Placement of Grade Nine Learners in Senior Schools"
[25]: https://kicd.ac.ke/wp-content/uploads/2019/07/SERIES-5-FParental-Roles.pdf "KICD: The Role of Parents in Competency Based Curriculum (Series 5)"
[26]: https://kicd.ac.ke/faqs/what-is-the-parents-role-in-the-new-curriculum/ "KICD FAQ: What is the parents’ role in the new curriculum?"
[27]: https://www.knec.ac.ke/wp-content/uploads/2022/08/VIEW-OF-LEARNERS-DETAILS-BY-PARENT-OR-GUARDIAN.pdf "KNEC: View of Learners Details by Parent or Guardian"
[28]: https://www.knec.ac.ke/wp-content/uploads/2022/08/REGISTRATION-TRANSFER-AND-CAPTURE-OF-SCORES-FOR-LEARNERS-BY-SCHOOL.pdf "KNEC: Registration, Transfer and Capture of Scores for Learners by School"
[29]: https://www.education.go.ke/sites/default/files/2025-06/Students%20Master%20Register%20team%20unveiled%20.pdf "Ministry of Education: Team to Create National Register for All Students Unveiled"
[30]: https://www.education.go.ke/sites/default/files/2022-05/2020RH_NationalSchoolReEntryGuidelines.pdf "MoE National Guidelines for School Re-Entry in Early Learning and Basic Education"
[31]: https://www.education.go.ke/sites/default/files/2022-05/CIRCULAR-ON-SAFETY-AND-SECURITY.pdf "MoE Circular on Safety and Security of Boarding Secondary Schools"
[32]: https://www.education.go.ke/sites/default/files/2022-12/BASIC%20STANDARD%20REQUIREMENTS%20FOR%20REGISTRATION.pdf "MoE Basic Standard Requirements for Registration of Educational and Training Institutions"
[33]: https://kicd.ac.ke/cbc-materials/ "CBC Materials, Kenya Institute of Curriculum Development"
