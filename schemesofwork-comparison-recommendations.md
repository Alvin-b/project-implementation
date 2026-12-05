# Schemes-of-work workflow comparison and recommendations

## Main conclusion

The external site’s strongest protection against a scheme “not fitting” is not its visual table. It is the scheduling model behind the table. It asks for a bounded teaching window—first week/lesson and last week/lesson—then accounts for term breaks and interruptions before placing selected subtopics into lesson slots. The current ElimuTrack generator asks only for lessons per week and a start week, then places curriculum content sequentially into a generic week/lesson grid. ElimuTrack should adopt the external site’s calendar-aware allocation model first, then improve the print layout.

The public creator itself is authentication-gated, so the complete creation form could not be submitted without an account. However, the public generated preview, public product pages, and the unauthenticated Flutter app bundle expose the relevant workflow labels and controls. The findings below therefore separate directly observed behavior from bundle-derived behavior.

## What the external site provides

The public site describes a step form that lets a teacher customize the subject, form/grade, topics and subtopics, lessons per week, term breaks and other details, then preview and print the result. It also says that created schemes can be managed from a dashboard. [1]

The current v2 public landing page adds the more specific workflow: choose grade and subject, select scheme or lesson plan, customize term and weekly lesson allocation, adjust topics/subtopics and lesson flow to match the school calendar, and preview, print and manage the result. It also names set books, breaks and school details as scheme inputs. [2]

The public generated Grade 6 Mathematics preview has the expected Kenyan scheme columns: WK, LSN, STRAND, SUB-STRAND, LESSON LEARNING OUTCOMES, LEARNING EXPERIENCES, KEY INQUIRY QUESTIONS, LEARNING RESOURCES, ASSESSMENT METHODS and REFLECTION. It includes a school/teacher header area, optional signature and teacher-detail settings, an inline-editing instruction, a Preview/Download flow, and Word/PDF download choices. [3]

The public scheme listing confirms that generated rows are allocated to a defined range. For example, one Grade 6 Mathematics scheme is shown as five lessons per week, from Week 1 Lesson 1 to Week 14 Lesson 5. Other public examples start at Week 2, end at Week 12 or Week 13, and show interruption labels such as midterm, reporting, examinations and closing. This demonstrates that the output is not merely “N lessons per week from Week 1”; the final range reflects the configured calendar. [4]

The unauthenticated Flutter app bundle contains the creation workflow’s field labels and route strings. The relevant controls include:

- subject/grade/topic and subtopic selection;
- a choice of reference or topic scope, including custom topic selection;
- “Lessons Per Week”;
- “First Lesson” — the week and lesson where teaching starts;
- “Last Lesson” — the week and lesson of the final lesson of the term;
- an optional “Double Lesson” that merges two consecutive lessons;
- “Term Breaks & Interruptions”;
- break title, break start and break end;
- an option for exactly one week or more/less than one week;
- topic rearrangement by drag-and-drop;
- validation messages for missing break details, missing subtopics and missing lessons;
- scheme preview, edit, update breaks, delete, PDF download and editable Word download.

These labels were extracted from the public app bundle, not inferred from ElimuTrack. The app API endpoints are authentication-protected, so no private scheme was created or modified during this inspection.

## What ElimuTrack currently does

ElimuTrack’s scheme page has a clean three-part workflow: choose class, learning area and term; select strands/sub-strands; then generate and edit the table. It already uses curriculum records, suggested lesson counts, manual row editing, duplicate-slot protection, Word download, browser print/PDF, and links from each scheme row to lesson plans and records of work. [5]

The current automatic allocator starts at the selected start week and lesson 1. For each selected sub-strand it repeats the curriculum record for its suggested lesson count, increments the lesson number, and moves to the next week after the configured lessons-per-week value. The frontend stops after week 40. It has no term end week, end lesson, school-calendar dates, break periods, interruption rows, or double-lesson option. [5]

The backend correctly prevents overwriting an existing week/lesson slot. It skips occupied slots, repairs older blank curriculum rows, validates week 1–40 and lesson 1–20, and reports created, skipped and repaired counts. This is safe data behavior, but it does not make the schedule fit the actual term. [6]

The scheme display is intentionally wide: it has eleven columns including actions and a minimum width of 1,180px. The print CSS changes the table to 100% width and 8px text in landscape, but it does not provide explicit column widths. The Word export uses a fixed-layout table, 8px text and ten columns, but also has no `<colgroup>` widths. Long CBC outcomes and learning experiences can therefore create very tall rows and unpredictable page breaks, especially when the browser or Word chooses the widths. [5]

Lesson plans already receive the exact scheme row’s outcomes, inquiry, resources, experiences, week, lesson, strand and sub-strand. Records of work also build a book row from scheme lessons and link the subsequent record and lesson plan back to the same scheme row. This linkage is a strength and should be preserved while the allocator is improved. [7] [8]

## Diagnosis of the “not fitting” problem

### 1. Primary cause: term-capacity and calendar mismatch

This is the highest-probability cause. ElimuTrack may generate more lesson slots than the school actually has between opening and closing, because it knows only lessons per week and a starting week. A 14-week term with five lessons per week has 70 available slots before breaks. If Week 8 is midterm and Week 14 is assessment/closing, the usable teaching capacity is materially lower. ElimuTrack currently continues through every generated week and does not reserve or remove those interruptions.

The external workflow explicitly solves this with first/last lesson and break ranges. Its public examples show schemes ending at different weeks and lessons, rather than always filling a fixed generic term. [3] [4]

### 2. Secondary cause: topic/subtopic lesson allocation

ElimuTrack expands each selected sub-strand by its suggested lesson count, which is a useful CBC-aware default. But the teacher cannot see a capacity calculation before generation, cannot allocate a different number of lessons to a selected sub-strand, and cannot split or merge lessons during generation. The external workflow exposes a lesson-structure stage, validates selected lessons, supports double lessons, and allows topic rearrangement. The bundle also contains `termCounts`, `termCountsValid`, `suggestedLessonsPerWeek`, `firstWeek`, `firstLesson`, `lastWeek`, `lastLesson`, `breaks` and `termCoverage`, indicating that the generator validates the planned scope before final creation.

### 3. Print/layout cause: wide rows with no controlled column model

ElimuTrack’s table has the correct content fields, but the print version is still a browser table whose widths are left largely to layout negotiation. Ten long-content columns cannot fit comfortably on A4 without a deliberate width policy, smaller but readable typography, controlled word breaking, and page-break rules. The horizontal scroll on screen is useful, but it does not solve print/PDF fit. The Word export is especially vulnerable because its fixed layout has no explicit column-width group.

The external public preview presents a print-oriented document with the same broad column set, and its app bundle explicitly describes the PDF as “Print-ready, layout never shifts.” That is the behavior ElimuTrack should target, not necessarily the external site’s exact styling. [3]

### 4. Missing editing and recovery controls

ElimuTrack can edit individual rows after generation and can add a row manually. It does not yet provide a visible pre-generation schedule summary, a “fit to available term” warning, a break editor, topic reorder, a move-to-next-free-slot action, or a structured way to shorten/extend the selected scope. As a result, teachers discover the mismatch after the scheme is already generated.

## Recommended implementation order

### Phase 1: make generation calendar-aware

Add a **Term calendar and capacity** step between term selection and strand selection. It should include:

- first teaching week and lesson;
- last teaching week and lesson;
- lessons per week;
- optional double-lesson mode;
- break/interruption entries with title, start week, end week, and whether the interruption consumes the whole week or selected lessons;
- a live capacity counter showing total available slots, selected curriculum lessons, and remaining/overflow lessons;
- a clear warning before generation when the selected scope exceeds capacity.

Keep the existing start-week behavior as a compatibility default, but calculate a default end position from the selected term rather than silently assuming week 40. Do not delete or overwrite existing rows. Preserve the backend’s current occupied-slot protection and return a structured overflow report rather than only a toast.

### Phase 2: add allocation controls

Add a pre-generation “Lessons structure” review. Each selected sub-strand should show its suggested count, editable allocated count, and the weeks/lessons it will occupy. Provide drag-and-drop or up/down topic ordering, a split/merge control, and a “double lesson” indicator. The teacher should be able to choose whether to keep curriculum order or rearrange it.

For CBC fidelity, suggested counts should remain the default and should be clearly marked as suggested rather than official timetable requirements. Any teacher override should be stored with the generated scheme so later regeneration does not unexpectedly change the teacher’s plan.

### Phase 3: model interruptions as first-class schedule rows

Represent breaks and special weeks explicitly. A break should not be stored as ordinary curriculum content with a fake strand. Instead, use a schedule metadata structure keyed by stream, learning area and term. The renderer can show a shaded “MIDTERM BREAK”, “ASSESSMENT”, “REPORTING” or “CLOSING” band between lesson rows, while the allocator excludes the affected slots.

This will also make the record-of-work view more truthful: it should show a break marker but should not ask the teacher to record work for it.

### Phase 4: fix document fit and export

Create one shared print/export renderer for browser print, PDF via the print dialog, and Word-compatible HTML. Use explicit column widths, for example narrower WK/LSN columns, medium Strand/Sub-strand columns, and the largest widths for outcomes and experiences. Add `overflow-wrap:anywhere`, controlled line-height, and `page-break-inside: avoid` for rows where possible. Repeat the table header on each printed page.

For the scheme itself, prefer a dedicated print document instead of printing the dark interactive table. Keep the interactive table horizontally scrollable on screen, but render the print document with white background, black text, no actions column, explicit landscape A4 settings, and a compact but readable font. Add a user choice between “compact full scheme” and “one lesson per page” only if testing shows the compact version remains unreadable.

For Word export, add a `<colgroup>` with explicit percentages and include a proper document header, school name, teacher name, term, grade and subject. Add signature lines and configurable teacher details, since the external workflow exposes those as profile settings. [3]

### Phase 5: improve the mobile workflow without making it busy

Keep the mobile app’s clean navigation. Use a short wizard with one decision per screen: class/learning area, term, calendar capacity, curriculum scope, lesson structure, preview and save. Show capacity as a simple progress card rather than a dense table. On the final preview, use a horizontal document viewer with a “fit width” mode and a separate “print/export” action; do not force the full ten-column scheme into a narrow phone viewport.

The mobile app should use the same allocation payload and backend-generated rows as the web app. The existing scheme → lesson plan → record-of-work IDs and workflows should remain unchanged.

## Acceptance checks before implementation is called complete

A generated scheme must never silently exceed the configured last lesson. If it cannot fit, the user must see the exact number of unallocated lessons and the sub-strands affected before saving.

A midterm break from Week 8 through Week 8 must remove that week’s teaching slots from allocation. A two-week interruption must remove both weeks. A break marker must not appear as a normal curriculum lesson in the record book.

Changing from three to five lessons per week must recalculate capacity and the proposed week/lesson positions before generation. Changing the start or end lesson must do the same.

A selected sub-strand with four suggested lessons must be able to remain four lessons, be overridden to a teacher-entered count, or be split across the available slots without duplicating or dropping content silently.

The printed scheme must be landscape A4, repeat its header row, exclude action buttons, keep long outcomes inside their cells, and produce stable column proportions in both browser print/PDF and Word. Test at least a long Grade 6 Mathematics scheme and a long PP1/PP2 learning-area scheme.

Every generated row must still open the exact linked lesson plan and record-of-work entry. Existing rows and existing lesson-plan/record links must survive regeneration and calendar edits.

## References

[1]: https://schemesofwork.com/ "Schemes of Work – Free Schemes of Work Online Generator"
[2]: https://v2.schemesofwork.com/ "Schemes of Work v2 public workflow"
[3]: https://schemesofwork.com/generate-pdf?preview&scheme_id=1962069 "Public Grade 6 Mathematics scheme preview"
[4]: https://schemesofwork.com/schemes-of-work-2026?scheme_id=1962069 "Public scheme listing and week/lesson range"
[5]: https://github.com/Alvin-b/project-implementation/blob/main/src/elimu/pages/Schemes.tsx "ElimuTrack scheme generation and print/export implementation"
[6]: https://github.com/Alvin-b/project-implementation/blob/main/src/lib/elimu/worker.server.js "ElimuTrack scheme bulk-save and occupied-slot handling"
[7]: https://github.com/Alvin-b/project-implementation/blob/main/src/elimu/pages/LessonPlans.tsx "ElimuTrack lesson-plan linkage and template"
[8]: https://github.com/Alvin-b/project-implementation/blob/main/src/elimu/pages/RecordOfWork.tsx "ElimuTrack record-of-work linkage and print template"
