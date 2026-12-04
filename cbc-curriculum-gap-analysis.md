# CBC curriculum gap analysis for ElimuTrack

## What is already implemented

The repository already contains a useful school-operations and curriculum-planning foundation. It has learner enrolment, streams, attendance, observations, marks, report cards, lesson plans, schemes of work, timetables, records of work, narrative progress notes, KICD design records, approved-resource references, rubric indicators, and teacher/admin access controls. The curriculum catalogue also contains a bundled KICD-derived dataset with 2,230 curriculum items and separate KICD design indexes.

The strongest implemented CBC-aligned capability is the planning layer. Lesson plans, schemes, records of work, and progress records can be linked to strands and sub-strands. The rubric screen supports learner-by-learner performance levels of EE, ME, AE, and BE against imported indicators. The system also keeps learner UPI/NEMIS and KNEC fields and has a printable report-card view.

There is, however, an important distinction between code existing and a feature being implemented for a school user. The repository contains a generic `CbcModule` page and a registry of CBC modules, but `App.tsx` does not import or expose that page in the main navigation. The CBC server also contains routes for the modules, KEMIS CSV, TPAD summary, and parent links, but there is no corresponding user-facing workflow in the main application. These should be classified as backend or scaffolded functionality, not as complete product features. This is consistent with the unchecked roadmap in `roadmap.md`, which still lists the major CBC additions as outstanding.

## The material curriculum gaps

### 1. The learning-area model is incomplete and causes downstream reporting gaps

The application currently chooses between six `PRIMARY_SUBJECTS` for every Grade 1–6 learner and nine `JSS_SUBJECTS` for every Grade 7–9 learner (`src/elimu/lib/curriculum.ts:9-28, 41-56`). That is too narrow for the official CBC structure.

For lower primary, the KICD framework specifies Literacy/Braille Literacy, Kiswahili or KSL, English, Mathematics, Environmental Activities, Hygiene and Nutrition Activities, Religious Education, and Movement and Creative Activities. ICT and pertinent and contemporary issues are cross-cutting. The current six-subject model does not represent Literacy Activities, Hygiene and Nutrition Activities, or the Braille/KSL variants as proper learning areas. [1]

For upper primary, the official list includes English, Kiswahili/KSL, Home Science, Agriculture, Science and Technology, Mathematics, Religious Education, Creative Arts, Physical and Health Education, and Social Studies, with optional foreign languages, indigenous languages, KSL, and Braille literacy. The current six primary subjects omit at least Home Science, Agriculture, Science and Technology, Social Studies, Physical and Health Education, optional languages, and Braille literacy. [1]

For junior school, KICD specifies 12 core subjects: English, Kiswahili/KSL, Mathematics, Integrated Science, Health Education, Pre-Technical and Pre-Career Education, Social Studies, one religious-education option, Business Studies, Agriculture, Life Skills, and Sports and Physical Education. Learners may additionally choose one or two options such as Visual Arts, Performing Arts, Home Science, Computer Science, foreign languages, KSL, or indigenous languages. The current nine-item list lacks Health Education, Business Studies, Life Skills, and Sports and Physical Education as distinct learning areas, and it does not model the optional-subject selection rules. [1]

This is a high-priority data-model gap because marks, rubrics, schemes, timetables, reports, SBA exports, and pathway recommendations all depend on the subject catalogue. The application should replace hard-coded subject arrays with versioned, grade-specific curriculum offerings sourced from KICD designs. Each offering should carry level, grade, learning area, compulsory/optional status, language or accessibility variant, strands, sub-strands, outcomes, suggested lessons, and assessment expectations.

### 2. Core competencies and values are defined but not assessed and reported end to end

The repository defines the seven official core competencies—Communication and Collaboration, Self-efficacy, Critical Thinking and Problem Solving, Creativity and Imagination, Citizenship, Digital Literacy, and Learning to Learn—in `src/elimu/lib/cbc.ts:4-12`. It also defines eight national values in `src/elimu/lib/cbc.ts:14-23`.

That is only a vocabulary layer. The report card currently displays subject scores, a derived rubric band, attendance, fee balance, and a pathway outlook; it does not display learner-level competency evidence or values (`src/elimu/pages/ReportCard.tsx:143-260`). There is no clear workflow for selecting an observable competency indicator, recording evidence, identifying the assessor and context, or aggregating evidence into a term/year judgement.

The KICD framework makes the seven competencies an outcome for every learner, and the KNEC CBA framework treats the School Year Report as a comprehensive report containing qualitative and quantitative information for each learning area and other aspects of learning, including values and participation in community service learning. [1] [2]

Needed features are: competency indicators by grade and learning area; evidence entries linked to lessons, projects, observations, and portfolios; self-assessment and peer-assessment; values observations; moderation or sign-off; term and annual aggregation; and a School Year Report section for competencies, values, strengths, gaps, and improvement strategies. The current four-band scale can remain, but it must be attached to evidence-based criteria rather than being inferred from a 0–100 mark.

### 3. The current marksbook is not a complete Competency Based Assessment system

The current marksbook stores one score per learner and subject and derives EE/ME/AE/BE from score thresholds. That is useful for a conventional marks register, but CBA is a continuous process using multiple sources and opportunities to show what a learner knows, needs to learn, has learned, and can do. KNEC lists tests, observations, checklists, rubrics, journals, portfolios, learner profiles, anecdotal records, oral/aural questions, rating scales, and projects as possible tools. [9]

The application has some of these pieces separately—observations, progress notes, rubric indicators, and a generic portfolio module—but it does not yet join them into a learner assessment record. Missing capabilities include diagnostic assessment before learning, formative task capture, project/task workflows, assessment criteria and performance indicators, evidence provenance, reflection, intervention plans, reassessment, and a complete assessment sheet per learning area.

The system should introduce an assessment-event model rather than treating `marks` as the primary record. An assessment event should identify grade, learning area, strand, sub-strand, outcome, task type, date, assessor, criteria, score or level, evidence, feedback, learner reflection, and next action. A subject-level mark can then be derived from the approved school/KNEC rules instead of being the source of truth.

### 4. School Year Reports and the PP2 School Readiness Report are missing

The current printed report card is not the KNEC-style School Year Report. It is a school-designed score sheet with subject scores, attendance, fees, a pathway recommendation, and signature lines. The KNEC CBA framework requires a School Year Report for every learner in each grade, with qualitative and quantitative information in each learning area and information on other aspects of learning. [2]

The product needs distinct report templates for: PP1/PP2 school-readiness reporting; Grade 1–3 end-of-year reporting; Grades 4–6 reporting; Grades 7–9 reporting; and stage-based SNE reporting. Reports should include learning-area achievement, core competencies, values, CSL where applicable, pertinent and contemporary issues where recorded, attendance, teacher comments, parent/guardian acknowledgement, and recommended support actions. A report version should be locked after issue while allowing an auditable correction process.

### 5. Pre-primary is only a simplified checklist, not full PP1/PP2 CBC support

A `preprimary` module is defined in `src/elimu/lib/cbc.ts:81-90`, but it only provides five selectable activity areas and a Consistently/Sometimes/Not yet rating. The official framework specifies six pre-primary learning areas, including Pre-Braille Activities. It also expects school-readiness assessment at the end of PP2. The KNEC framework names observation schedules, checklists, oral work, portfolios, group projects, written or computer-based assessment as relevant tools across the early years. [1] [2]

The missing implementation includes PP1 versus PP2 progression, school-readiness domains, Pre-Braille, observation evidence, oral/aural evidence, group projects, child development notes, parent input, transition recommendations, and the PP2 School Readiness Report. The current lower-primary model also does not preserve the special language and accessibility choices needed for KSL, Braille, or other communication modes.

### 6. Portfolio evidence is scaffolded but not a complete learner portfolio

The portfolio definition supports a learner, title, learning area, strand/sub-strand text, date, teacher note, and one file up to 5 MB (`src/elimu/lib/cbc.ts:51-66`). The server supports signed file access. This is a good base, but a compliant portfolio needs more than file storage.

KNEC defines a portfolio as a systematic collection of learner work created over time in response to specific learning outcomes. [2] The product needs portfolio folders or collections by learner, grade, learning area, outcome, and term; multiple evidence items per task; metadata for author and evidence type; learner reflection; teacher feedback; rubric linkage; version history; consent and retention controls; offline capture/sync; and report inclusion. It also needs explicit validation that an item is evidence of a stated outcome rather than an unclassified attachment.

### 7. KNEC SBA and national-assessment readiness is incomplete

The `sba` module definition and `/api/cbc/sba.csv` endpoint are present, but the feature is not exposed in `App.tsx`, and the CSV is not evidence that the system is integrated with the KNEC CBA portal. The current form uses free-text learning areas, a generic task title, a term, and a 0–100 score. [3]

Current KNEC guidance requires schools to administer SBAs at every grade, maintain evidence on assessment records, report progress to learners and parents/guardians, and ensure all learners undertake SBAs. Summative assessment occurs at the end of Grade 6 and Grade 9 for the age-based pathway. [3]

KJSEA eligibility also depends on having KPSEA results and Grade 7 and Grade 8 SBA scores in all learning areas. KJSEA includes project components, such as Creative Arts & Sports and Pre-technical Studies projects, and requires accurate candidate registration, subject entries, assessment numbers, and special-needs arrangements. [4]

The system therefore needs grade- and learning-area-specific SBA task templates; KNEC task/version metadata; task windows and deadlines; assessment-centre and candidate registers; assessment number and UPI validation; project milestones; attendance and submission status; score sheets; evidence attachments; moderation; missing-score exceptions; transfer history; controlled CSV exports matching the required field structure; and a clear human workflow for portal upload and reconciliation. It should not claim direct KNEC integration unless an approved API exists.

### 8. Community Service Learning is only a generic project record

The CSL module definition captures a class, project, members, activities, reflections, term, and a four-level assessment (`src/elimu/lib/cbc.ts:71-79`). This is a useful prototype, but it omits the actual CSL lifecycle required by the framework: community need identification, community partner, consent and safeguarding, planning, roles, resources, risk assessment, implementation logs, learner participation, evidence, reflection, assessment criteria, and outcome review.

The Ministry’s JSS guidance says schools shall initiate CSL activities, engage all learners, collaborate with parents and communities, and maintain partnerships with relevant organisations or stakeholders. [5] The BECF describes CSL as experiential learning linked to meaningful human, safety, educational, or environmental needs and brought back into the classroom through reflection. [1]

CSL should become a project workspace with individual learner participation records even when the project is group-based. This matters because group membership alone cannot demonstrate each learner’s competency attainment.

### 9. Senior-school support is a record form, not a pathway-planning system

The application has pathway constants and a score-based recommendation screen, and the generic `senior` module can record a pathway, track, subject combination, placement, and status. The current recommendation model averages marks across hard-coded subject IDs and labels the highest average as a recommendation (`src/elimu/pages/Pathways.tsx`).

Official CBC pathway selection is broader than subject-score matching. The BECF describes pathways, tracks, learner interests, abilities, talents, and career aspirations. The Ministry’s JSS guidance requires a rigorous career-guidance programme, needs-based guidance for all learners, collaboration with parents/guardians, and exposure to job shadowing and other career experiences. [1] [5]

The missing features are a learner interest and talent profile; career guidance sessions; learner and parent preference capture; counsellor notes; subject-combination eligibility rules; pathway and track catalogue by intake year; school/programme choices; placement and transfer workflow; appeals; and a transparent explanation of how recommendations were generated. The system should present recommendations as guidance, never as an automated placement decision.

### 10. SNE support is not yet a full inclusive or stage-based pathway

The `sne` module provides a need, a main goal, accommodations/support, progress notes, next review date, and term (`src/elimu/lib/cbc.ts:97-108`). The KICD SNE catalogue includes adapted curriculum designs for hearing, physical, and visual impairment across levels, plus prevocational and vocational stage-based designs. [7]

The product needs learner screening and functional assessment; disability and communication profile; assistive-device register; adapted learning outcomes; individual education plan goals and short-term objectives; accommodations and modifications; therapy/support-team notes; accessible assessment modes; transition planning; parent consent; review meetings; and stage-based progression. KJSEA regulations also require special-needs information at registration, documentary evidence, adapted assessment formats, adjusted duration, and specialised equipment. [4]

A single free-text “area of need” field is not enough for legal, educational, or operational purposes. Sensitive SNE and health data also requires stricter role permissions, audit logs, retention rules, and encrypted access paths.

### 11. Values-based education, citizenship, environmental education, and PCIs are not operationalized

The Ministry’s JSS guidance expects citizenship education, environmental education, values-based education, career guidance, religious education programmes, and non-formal/informal learning to be implemented through a whole-school approach. It specifically calls for citizenship and environmental clubs, a values coordination committee, career guidance, and programming non-formal activities in the timetable. [5]

The application has no structured value-observation workflow, citizenship/environmental activity records, PCI catalogue, pastoral programme, guidance-and-counselling case workflow, or whole-school values dashboard. The values constants are present, but there is no evidence trail showing where and how a value was nurtured or observed. KICD also provides separate values-based resource books for teachers, institutional leaders, senior-school teachers, and caregivers, reinforcing that VbE is not just a report-card field. [10]

### 12. Clubs, games, PE, and talent development need a real co-curricular record

The generic clubs module records activity type, title, role, achievement, and date. It does not capture attendance, participation periods, coach/patron, competition level, performance evidence, safety, consent, learner talent profile, or progression into senior-school Arts and Sports Science choices. The JSS guidelines identify clubs, sports, societies, assemblies, and other non-formal programmes as part of school implementation and require them to be programmed in the timetable. [5]

A usable implementation should support clubs and teams, membership, attendance, roles, fixtures/events, results, awards, skills/talent observations, patron reports, safeguarding incidents, and learner portfolio links.

### 13. Parent engagement is too narrow

The backend contains parent-link creation and a public parent view that exposes marks, attendance, one competency record, fee balance, and homework. There is no main-navigation workflow for generating, distributing, revoking, or auditing links, and the view is not a full School Year Report or two-way engagement channel.

The BECF treats Parental Empowerment and Engagement as a core CBC pillar. KNEC guidance expects feedback to learners and parents/guardians, and its parent guidance uses an assessment number to view learner details and submitted assessments. [1] [3] [9]

The system needs parent accounts or secure link lifecycle controls; report delivery and acknowledgement; consent; messaging and meeting records; homework/project support; parent feedback; notification preferences; and controls preventing sensitive data such as health, discipline, and SNE information from appearing in a general parent view.

### 14. Learner identity, transfers, and KNEC/MoE records need stronger lifecycle support

The data model stores NEMIS UPI and KNEC numbers and has a basic KEMIS CSV route. KNEC explains that the learner’s UPI/assessment number is used to track progress through basic education, and that transfers require formal records and the assessment number. [9] The current `/api/kemis.csv` is a learner snapshot export, not a full KEMIS/NEMIS exchange or transfer-letter workflow.

Needed features include immutable identity history; assessment-number validation; admission, transfer, release, and acceptance letters; transfer status; duplicate detection; grade progression; school-year rollover; archived reports; missing-data checks; import/export reconciliation; and audit logs. Any KEMIS/NEMIS integration should be described as an export/import workflow unless the Ministry provides a supported integration interface.

### 15. Teacher evidence and professional support are not the same as TPAD

The server’s `/api/tpad` route counts lesson plans, records of work, schemes, progress notes, and timetable entries. That is an evidence summary, not a full TPAD implementation. There is no appraisal cycle, standards/targets, observation instrument, teacher self-assessment, supervisor review, evidence approval, comments, development plan, or sign-off.

If TPAD is included, it should be explicitly labelled as a school evidence dashboard unless the product is aligned to the current TSC TPAD forms and workflow. The safer first release is a teacher portfolio and evidence summary that can be exported for use in the official process without pretending to replace it.

### 16. Welfare and administration modules are useful, but not curriculum-complete

The repository defines textbooks, capitation, discipline, health, and feeding modules. These support the broader school ERP, but they are not substitutes for the missing CBC learning, assessment, and reporting workflows. Each also needs privacy and audit controls: health and discipline records are sensitive; feeding needs attendance/meal reconciliation and allergy or nutrition flags; textbook inventory needs stock, issue, return, loss, and procurement history; and capitation needs budget, vote-head, approvals, supporting documents, and period reports.

The Ministry’s strategic plan identifies learner health, food and water security, mental health, safety, cyberbullying, substance abuse, mentorship, guidance and counselling, peace education, and emergency management as material education concerns. [6] These should be considered a second-phase welfare and safeguarding workstream, not mixed into the core academic assessment schema.

## Highest-priority implementation sequence

### Priority 0: Correct the curriculum and assessment foundation

1. Replace hard-coded subject arrays with a versioned KICD curriculum catalogue for PP1 through Grade 12 and stage-based SNE.
2. Add the full learning-area, language, optional-subject, strand, sub-strand, outcome, competency, value, PCI, and suggested-lesson model.
3. Introduce a unified assessment-event and evidence model.
4. Build the School Year Report and assessment-sheet generator, with PP2 School Readiness Report support.
5. Add competency and value evidence capture and report-card aggregation.
6. Make learner UPI/assessment number, grade, school year, and transfer history first-class identifiers.

### Priority 1: Complete the mandatory CBC learner workflows

1. Expose the CBC modules in the application navigation with permissions and clear module ownership.
2. Complete portfolio evidence, including outcome/rubric linkage, reflection, and multiple files.
3. Complete SBA task/project management for Grades 4–9 and prepare Grade 10–12 support for the current framework.
4. Implement CSL with individual participation, community partner, safeguarding, reflection, and assessment.
5. Implement PP1/PP2 observation and school-readiness workflows.
6. Build SNE IEPs, functional assessment, adaptations, accessible assessment, and transition planning.
7. Upgrade pathway recommendations into career guidance, interest/talent, preference, parent engagement, and placement workflows.

### Priority 2: Whole-school CBC implementation

1. Add VbE, citizenship, environmental education, PCIs, pastoral/guidance, and mentorship records.
2. Add clubs, games, PE, talent, and co-curricular participation linked to learner profiles.
3. Add parent report access, acknowledgement, feedback, messaging, and meeting records.
4. Add school-year rollover, report archive, learner transfer, and KEMIS/NEMIS reconciliation.
5. Turn the TPAD evidence count into a clearly bounded teacher portfolio/evidence workflow.

### Priority 3: Welfare, resources, and governance

1. Add privacy, audit trails, retention, consent, and role-based restrictions for health, discipline, SNE, parent, and assessment records.
2. Complete textbook inventory and approved-resource alignment.
3. Complete capitation budgeting and reporting.
4. Complete feeding, health, safeguarding, attendance-risk, and referral workflows.
5. Add dashboards for headteachers and curriculum leaders showing curriculum coverage, assessment completeness, missing evidence, intervention needs, and parent feedback.

## Bottom line

The system is best described as a CBC-aware school ERP prototype with curriculum planning, basic marks/rubrics, and a substantial but mostly unexposed CBC extension scaffold. The largest compliance risk is not the absence of another form; it is that the current data model still treats a numeric subject mark as the central learning record, while CBC requires continuous, evidence-based reporting of knowledge, skills, attitudes, values, competencies, projects, portfolios, and learner progress.

The first engineering milestone should therefore be the curriculum catalogue plus unified assessment/evidence plus School Year Report. After that foundation is correct, the existing module definitions for portfolios, SBA, CSL, PP1/PP2, pathways, SNE, clubs, parent access, and welfare can be promoted from generic JSON records into auditable, grade-aware CBC workflows.

## References

[1]: https://kicd.ac.ke/wp-content/uploads/2019/08/BASIC-EDUCATION-CURRICULUM-FRAMEWORK-2019.pdf "Basic Education Curriculum Framework 2019, Kenya Institute of Curriculum Development"
[2]: https://www.knec.ac.ke/wp-content/uploads/2021/06/CBA-Age-Based-Regular-Framework.pdf "Competency Based Assessment Framework: Age-Based Regular Pathway, Kenya National Examinations Council"
[3]: https://www.knec.ac.ke/wp-content/uploads/2026/02/KPSEA-KJSEA-USER-GUIDE-1.pdf "User Guide on Management and Administration of KPSEA and KJSEA, Kenya National Examinations Council"
[4]: https://www.knec.ac.ke/wp-content/uploads/2026/02/KJSEA-REGULATIONS.pdf "KJSEA Regulations, Kenya National Examinations Council"
[5]: https://www.education.go.ke/sites/default/files/2023-01/Guidelines%20for%20Implementation%20of%20Junior%20Secondary%20Education%2017th%20Jan-compressed.pdf "Guidelines for Implementation of Junior Secondary Education, Ministry of Education"
[6]: https://education.go.ke/sites/default/files/2024-07/NATIONAL%20EDUCATION%20STRATEGIC%20PLAN%202023-2027-compressed_removed_0.pdf "National Education Sector Strategic Plan 2023–2027, Ministry of Education"
[7]: https://kicd.ac.ke/cbc-materials/curriculum-designs/sne-curriculum-designs/ "SNE Curriculum Designs, Kenya Institute of Curriculum Development"
[8]: https://www.education.go.ke/sites/default/files/BILLS/Sessional%20Paper_2802024.pdf "Sessional Paper No. 2 of 2024 on the National Policy on Education, Training and Research"
[9]: https://www.knec.ac.ke/wp-content/uploads/2021/10/UNDERSTANDING-THE-COMPETENCY-BASED-ASSESSMENT-CBA-pdf.pdf "Understanding the Competency Based Assessment, Kenya National Examinations Council"
[10]: https://kicd.ac.ke/cbc-materials/values-based-education-materials/ "Values-Based Education Materials, Kenya Institute of Curriculum Development"
