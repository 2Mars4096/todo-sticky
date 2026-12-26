---
name: Dockit
description: A calm working note with progressive goal and focus tools.
colors:
  note: "#FFF8DC"
  note-deep: "#F5EDBE"
  ruled-border: "#E8D9A0"
  goal-surface: "#F1E2A0"
  goal-surface-deep: "#E7D186"
  mission-surface: "#3E321B"
  mission-surface-deep: "#2B2112"
  ink: "#3D3520"
  ink-secondary: "#7A6F50"
  ink-muted: "#756747"
  accent: "#C4A44A"
  accent-deep: "#A8882E"
  focus-ring: "#856519"
  success: "#78956A"
  danger: "#B85F52"
typography:
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 650
    lineHeight: 1.2
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, Segoe UI, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.08em"
rounded:
  sm: "4px"
  md: "6px"
  lg: "10px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "7px 12px"
  input:
    backgroundColor: "{colors.note}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 10px"
  task-row:
    backgroundColor: "{colors.note}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "7px 12px"
---

# Design System: Dockit

## 1. Overview

**Creative North Star: "The Working Note"**

Dockit should feel like the one note already open beside the work: warm, compact, and immediately writable. The note surface carries daily work; goal and mission surfaces are distinct tools revealed progressively. Density is welcome when it keeps actions close, but the center task column must never be squeezed into an unusable strip.

The product rejects dashboard sprawl, space-game decoration that overpowers the task list, hidden hover-only actions, and routine modal flows.

**Key Characteristics:**

- Warm paper-toned working surface
- Compact but readable controls
- Structural responsive behavior instead of compressed columns
- Cinematic detail reserved for intentional focus mode

## 2. Colors

The palette is a restrained family of warm paper neutrals, graphite-brown ink, and a mustard accent, with the mission surface providing one earned dark contrast.

### Primary

- **Task Amber** (`#C4A44A`): primary task and focus selections and active controls. A deeper amber-brown (`#856519`) makes keyboard focus visible on paper.

### Secondary

- **Mission Umber** (`#3E321B`): Focus side panel and expanded Tracking Station.
- **Goal Straw** (`#F1E2A0`): long-term goals and manually reset Routines.

### Neutral

- **Working Paper** (`#FFF8DC`): main task canvas and inputs.
- **Pressed Paper** (`#F5EDBE`): header and secondary surface.
- **Ruled Edge** (`#E8D9A0`): dividers and low-emphasis borders.
- **Graphite Brown** (`#3D3520`): primary text.
- **Soft Graphite** (`#7A6F50`): supporting labels.

**The Paper First Rule.** Warm neutrals carry the working surface. Saturated accents signal state or action, never decoration.

## 3. Typography

**Display Font:** System UI sans
**Body Font:** System UI sans

**Character:** Native, compact, and quiet. Weight and spacing establish hierarchy without introducing a decorative display face.

### Hierarchy

- **Heading** (600): date and panel titles.
- **Content** (400): task, step, goal and project text. Root tasks retain 14px and steps 13px with a 1.5 line height; hierarchy comes from size and indentation.
- **Body** (400, 13px, 1.45): steps and capture fields. Outcome text and labeled task actions use 12px.
- **Label** (11px): supporting status, dates, and field labels. Uppercase tracking is reserved for short categorical labels and Focus telemetry.

**The One-Glance Rule.** A user should distinguish date, task, state, and action without reading explanatory prose.

Use these shared roles instead of classifying user text. Never change emphasis based on character count, the first visual/logical line, wrapping, completion or selection. Project text is regular content in full; a fixed page heading provides structure. CSS content/heading tokens and Flutter body/list-tile/heading themes own the defaults. Primary actions may use heading weight.

## 4. Elevation

The working note is tonally layered and mostly flat. Ambient shadow belongs to the outer frameless window and elevated overlays; routine task rows use background and border changes instead.

### Shadow Vocabulary

- **Window lift** (`0 6px 26px rgba(0,0,0,0.14)`): the frameless app shell against the desktop.
- **Overlay lift** (`0 8px 32px rgba(0,0,0,0.20)`): settings and Tracking Station.

**The Flat Working Surface Rule.** Task capture and editing remain visually attached to the note; shadows never turn every row into a card.

## 5. Components

### Buttons

- **Shape:** gently rounded (`6px`) for actions; compact circular controls suit close, date navigation, and Focus camera actions.
- **Primary:** Task Amber with Graphite Brown, 7px by 12px padding.
- **Hover / Focus:** stronger amber tint plus a visible 2px focus ring; state transitions stay within 150 to 200ms.
- **Secondary / Ghost:** paper tint or transparent background with a ruled border.
- **Targets:** task checkboxes have a 24px click target and a visible square matching the title font size (14px tasks, 13px steps); common task actions are at least 28px tall and capture controls are 32px. Preserve reachable hit areas as labels wrap.

### Chips

- **Style:** compact pill with a quiet surface tint and categorical label.
- **State:** selected chips receive stronger fill and non-color emphasis through weight or a check mark.

### Cards / Containers

- **Corner Style:** 6px to 10px.
- **Background:** paper-tone shifts for task tools; dark tonal shifts for mission telemetry.
- **Shadow Strategy:** flat by default, ambient only when elevated.
- **Border:** 1px low-contrast ruled edge.
- **Internal Padding:** 8px to 12px.

### Inputs / Fields

- **Style:** paper-tinted fill, 1px ruled border, 6px radius.
- **Focus:** clear amber border and focus ring.
- **Error / Disabled:** text plus icon or label, never color alone.

### Navigation

- At compact widths, named **Goals** and **Focus** entries replace idle rail columns. An active focus countdown remains beside Focus. Goals opens over the task surface; Focus opens its dialog. Escape or the backdrop dismisses these surfaces. Wider windows can use side panels.
- Keep the date header compact and the top capture field visible. The footer wraps without overlapping controls; the provider quick switch appears only in wider layouts.
- Settings groups **Tasks & storage**, **AI assistance**, **Integrations**, and **Updates**. Connection details and optional machine settings appear on demand. First launch starts with capture and an optional AI setup prompt.

### Task hierarchy and editing

- Lead with the task title, then saved Outcome, Due, and status information. Selected tasks expose **Focus / Add step / Suggest steps with AI / Move / Delete**; Delete is directly available beside the other actions. Essential actions are available through selection and keyboard focus.
- Step groups collapse to a count and next-step summary. **Earlier tasks** is a separate, remembered disclosure for unfinished work from past dates. **Earlier steps (N)** within each task reveals read-only historical steps.
- Selection does not request AI. **Suggest outcome** is explicit inside an empty editor; its labeled suggestion becomes an editable draft through **Use suggestion** or Tab. Enter or leaving the editor commits; Escape cancels. Choosing a due date or clearing it stays a draft until **Save date** or Enter.
- **Complete / Revise / Stop** reviews an Outcome. Completion, partial progress, and stopping have distinct labels; a focus session never substitutes for this review.

### Planning and recovery

- **Plan** shows the selected date, available time, and optional configured machines before generation. Show proposed blocks chronologically and disclose unscheduled tasks. **Apply plan / Discard** makes commitment explicit; applying replaces only unfinished generated blocks for that planning date.
- Deletion and applied plans expose **Undo** near the working list. A failed write keeps the local edits and a persistent **Changes not saved / Retry save** notice; transient success feedback must not imply those edits reached storage.
- Settings, Focus, and planning dialogs contain keyboard focus and restore it to the invoking control or a stable task title on close.

### Star Focus

- The named compact entry shows an active timer; wider side tools retain their focus status. Cinematic orbital visuals remain inside expanded Mission Control or Tracking Station.
- The expanded surface is titled Focus Mode and frames each completed session as one named Solar Route leg from Earth through the Moon, Venus, Mars, Saturn, and home again.
- At compact widths, task and timer controls precede the orbital scene. **Start focus / Pause / Resume / Finish session** use functional labels. Completion says **Session saved**, then offers **Back to tasks** for outcome review. Logged duration is labeled planned.
- Wider windows pair one dominant map with one control column; travel log and retention controls stay secondary. Graphics construction, shader, or context failures reveal a projected SVG map while keeping session controls usable. **Try 3D again** retries rendering.
- Respect reduced motion with static decorative WebGL rendering and redraws for user or session changes. Release the renderer, observers, and animation work when the view closes.

## 6. Do's and Don'ts

### Do:

- **Do** expose task capture near the top of the default surface.
- **Do** keep essential task actions available to keyboard and touch users, not only pointer hover.
- **Do** switch compact side panels to overlays before the center column becomes cramped.
- **Do** provide generous invisible hit areas and visible corner cues for resizing the frameless window.

### Don't:

- **Don't** create dashboard sprawl that makes a small sticky-note window feel like a control center.
- **Don't** allow a crushed center task column caused by permanently expanded side panels.
- **Don't** let space-game decoration overpower the productivity workflow.
- **Don't** rely on hover-only or cryptic controls for the shortest path to a key action.
- **Don't** use modal-first flows for routine task capture or editing.

Settings uses one navigation row (Storage, AI, Integrations, Updates) and a stable viewport-bounded dialog height. Longer sections scroll internally while the header and Save/Cancel controls stay in place.

## Optional Note Materials

Paper remains the default. Settings → Style offers Frosted glass (soft warm-to-sage light and satin edges) and Liquid glass (curved specular highlights and a polished capture button). The material belongs to the note surface; task rows stay flat. Text retains warm graphite contrast. Effects are static, with no perpetual animation, and reduced transparency removes backdrop filtering from controls. The native window stays opaque.

Settings navigation now reads Storage, Style, AI, Integrations, Updates in a single row. Style changes apply immediately and persist locally, separately from Save/Cancel for native settings.

## Android copy density

Lead with controls and current data. Omit promotional intros, repeated page headings, generic offline reassurance and permanent how-to footers. Empty states use a short status next to an obvious capture action. Keep concise upload consent, conflict recovery, replacement warnings, save failures and accessible control labels at the point of action.

## Account and conflict controls

Use short labels and current data. Identity and sign-out share one row; sync toggle/action share the next. Progress has a compact stage, bar, counts and elapsed time. Connection details stay collapsed. Conflict/recovery review is a separate in-place view, with paired readable versions, explicit selection, visible deletion states, local saved copies and contextual export. Avoid standing descriptive paragraphs and raw JSON previews.

Independent sync edits combine automatically. Pending review shows only genuinely incompatible individual items/fields, with separate device/cloud choices and Apply choices. Unrelated changes survive either choice. Background polling never mounts progress in review or resets scroll/choices; changed issues alone require reselection. Full original comparisons remain in Saved copies.

## Android task controls

Daily root tasks expose a six-dot drag grip before the checkbox. Expanded actions use quiet, touch-sized Focus, Add step, Suggest and Move icons; horizontal dots disclose editing, copy, status and delete. Tooltips and accessible names retain action meaning without persistent text labels.

## Workflow additions: preserve prior fixes

The 2026-10-30 functional review is tracked in [plan 10](docs/history/interface-and-workflow.md#10-user-workflow-improvements). Apply these constraints to future additions:

- Reuse task/subtask ordering and editing; put planning inputs together inline and remember useful defaults.
- Keep Search and Progress intentional secondary destinations. Capture remains the launch surface; backlog awareness belongs at the existing Earlier tasks disclosure.
- Preserve direct desktop action icons, phone drag grips, quiet copy, stable Settings dimensions and aligned Outcome/Due fields. Do not restore Enter-to-add hints, duplicate Edit commands, a global history checkbox or idle compact rails.
- Keep task text/status styling intact. Use small, named status indicators at the granularity actually acknowledged by sync, with details available by keyboard, pointer and touch.
- Never shift a click target during pointerdown/blur. Keep enlarged-text, compact footer and filtered-list reorder checks when adding controls.
- Keep progress definitions honest: list date is not completion date, planned focus duration is not actual elapsed work, and incomplete history is not zero progress. Prefer readable totals and task lists over decorative metric cards.


## Desktop workflow implementation review

Search focuses its input immediately; Progress uses date/period selection, quiet totals and ordinary task lists. Both replace the center content on demand and offer Tasks to return. Keep new footer entries as named accessible icons and the account status as a small symbol; 340px normal-text production layout fits one row, with wrapping for enlarged text. Plan closes optional adjustments and brings a valid proposal into view. Scheduled routines have one Pause/Resume action and a noninteractive repeat symbol, avoiding a second checkbox-like action. Device-local scope is stated once beside Routines. Review evidence and remaining acceptance limits: [10-1](docs/history/interface-and-workflow.md#10-1-desktop-workflow).


## Phone workflow review

Search and Progress occupy intentional routes, leaving Notes as the default. Toolbar entries are accessible icons; account status opens details directly. Routine scope text and reset controls wrap, and Reset appears only for completed manual reminders. Planning Apply/Discard can wrap at enlarged text. Active Focus controls precede the orbital graphic; completion returns to the top so Review task is immediately reachable. Original-date task review expands the matching tree and preserves ordinary editing/Undo. Reviewed at 360px and 150% text with synthetic data.


Goals and Routines must honor the selected note material in both compact overlay and wide sidebar layouts. Use the shared `--note-material-surface` instead of a fixed yellow background; retain the established Paper fallback. Material review includes opening Goals at 340, 460 and 1000px, not just inspecting the note and Settings preview.


## Paragraph capture and editing

Keep the current task/subtask hierarchy. Task capture, title edits and step inputs support wrapped paragraphs and blank lines. Enter inserts a new line; Add/Save or desktop Cmd/Ctrl+Enter commits. Editors grow then scroll within the window. Long task bodies use normal weight, with explicit action controls and preserved accessible names. Phone capture/steps reserve keyboard space by reducing visible lines when the keyboard opens. No standing shortcut hints or extra notebook navigation.


## Task control spacing

Preserve equal visible gaps separately from touch targets. Desktop grip/checkbox use fixed 24px flex slots; title padding/margins must not differ for paragraph display. Phone daily and Earlier handles share TaskGrip, with 44px targets and a fixed optical right edge. Checkbox icons use explicit 24px sizing and title padding; control centers follow the first text line at enlarged sizes. Nested rows keep the same checkbox-to-text rule and intentional indentation. Expanded actions/history align to the actual title column.


## Compact phone control correction

The user's follow-up rejects the excess leading space in the first spacing pass. Phone root rows with a handle now have zero outer inset, a 24px grip slot, a 40px checkbox slot and 2px title inset. Painted dots begin at 14px and title text at 66px; optical gaps are 12px. Both controls retain the full scaled first-line height. Child rows keep their text 12px beyond the parent title; do not restore the 44px grip slot or 104px title start.


## Project-level planning on Android

Keep Assign to project in the existing task menu. Long-term goals open Project tasks; Plan across days is a single adjacent action, with linked work accessible nearby. The proposal page contains a date range, project minutes/day and weekdays-only control, then an editable flat task list and Add to daily tasks. Editing a proposed row changes its text/date/estimate; removing it is reversible by regeneration. No new home tab or dashboard cards. Preserve explicit apply, readable validation, stale-state errors and Retry save at the point of failure.


In project planning, label the undated breakdown action Suggest steps to distinguish it from Plan across days. Show Daily project budget with minute units in the selector. Proposal rows expose a named edit icon and a separate remove icon; do not repeat the apply workflow as standing instructional text. Keep consequential deletion, validation and recovery messages.


## Mac project parity

Long-term titles are the direct project entry. Reuse the center page, selected material and flat task styling. Full description/step paragraphs remain readable; editing uses inline textareas and named Save/Add actions. Suggestions and multi-day proposals stay editable before commitment. Keep date/minute labels and accessible names, but avoid teaching paragraphs or permanent workflow explanations. Keep removal and partial-save consequences visible at those decisions. Closed projects remain readable; completion stays deliberate. Project progress separates current date-list work from all-date plan totals.


Project revision uses one inline Save/Cancel pattern for descriptions, unscheduled steps and scheduled task text/work date. Cmd/Ctrl+Enter saves; Escape cancels only that draft. Return focus to the invoking control. Keep changed drafts visible when navigation is attempted and show the brief Save/Cancel prompt only then. A compact Project button returns from full daily-task review. Status/deadline and removal consequences remain explicit; AI proposals retain direct field editing and Apply/Discard.


## Task disclosure feedback

The task disclosure points right when closed and down when open. Pointer and touch rotate the glyph over 150ms and can reverse it mid-turn. Enter, Space and reduced motion show the final orientation immediately. Its hit area stays fixed and the content is immediately available.


## Phone motion and material (2026-11-28)

Motion confirms a state change: a task written (fresh-ink wash, light haptic), finished (ink strike across each rendered line, check settles), undone (receipt pill), or a day turned (short directional slide). Durations 120–280 ms with ease-out-quart or ease-out-expo; no bounce. Reduced motion makes every change instant. The Paper material carries a faint fibre grain; frosted and liquid materials stay flat. The date stamp (month over day) is the notebook's anchor; amber fills it only for today. Icons use the rounded Material family, outlined when idle and filled when selected. See [plan 27](docs/plans/27-phone-release-polish.md).


## Meeting follow-ups by project (2026-12-20)

A project row carries its name (semibold, one line with ellipsis), the open count, the disclosure chevron and the same Skip and Add as a suggestion, in the suggestions' button column. Its meetings start at the suggestion text column. Project rows and meeting titles share the panel's left edge; meetings without a project follow the projects. Rows sit on whole pixels. Projects open by default; pointer toggles turn the chevron and fade the meetings in, keys show the result at once.
