# Interaction refinement: review and completion task

Review date: 2026-11-30. Baseline: `b3e67f5` plus the uncommitted interaction-refinement changes. Inspect the working tree before editing; line references below describe the reviewed state and may move.

## Objective

Finish the existing Quiet Paper interaction refinement. Preserve its visual direction and all current capabilities. Correct the state transitions below, add focused regression coverage, and deliver an independently identified preview without replacing the installed application or its data.

This is a bounded follow-up, not a new redesign. Read applicable repository instructions, the current source, and `docs/interaction-refinement-report.md`. Historical reports are supporting evidence, not proof that the current candidate passed native or live-platform verification.

## Review findings

The following four P2 findings were confirmed by reading the changed production paths. F2 and the X web-assisted case of F4 were additionally reproduced through the newly built native macOS preview using synthetic data. F1 and F3 remain code-path findings without independent fault-injection reproduction in this review. Passing the current helper-function tests does not cover these component transitions.

### F1 — Do not automatically reopen a removed or archived stale draft

Evidence: `src/renderer/App.tsx:235-267`, `:309-316`.

The new automatic-selection effect runs whenever selection becomes empty. After successful archive/delete, the handler clears selection and then refreshes the snapshot and workflow. If either read rejects, the old snapshot remains, the action clears `busy`, and the effect can select the same draft again from stale data. A deleted draft becomes editable even though saving it fails; an archived draft can also be reopened unintentionally.

Required behavior:

- Automatic reopening must use an authoritative snapshot and an intentional entry/reopen trigger.
- Successful mutation followed by failed refresh must not remount the mutated draft from old data.
- Preserve unsaved-input guards, compact-layout behavior, archive/delete confirmation, and undo.
- Recovery should refresh state rather than repeat the completed mutation.

Regression cases: separately inject snapshot failure and workflow failure immediately after successful delete and archive. Assert that the old draft is not automatically reopened, the actual mutation occurs once, and refreshing successfully restores usable navigation. Also verify normal initial reopening and explicit navigation back to Drafts.

### F2 — Synchronize the new pending-publication badge with saved preparation

Evidence: `src/renderer/App.tsx:162-165`, `:389-405`, and `src/renderer/publishing/usePreparation.ts`.

The list badge reads the parent `workflow.preparations` snapshot. Saving preparation updates the preparation hook and native storage, but returning to the editor or changing pages does not refresh that parent snapshot. A newly saved X preparation therefore has no badge until another operation refreshes the workflow or the application restarts.

Required behavior:

- After preparation is successfully saved, the parent representation must reflect it without restarting.
- Completing or removing preparation must clear the corresponding badge.
- Do not introduce concurrent reads that overwrite newer state, or make a failed refresh look like a failed preparation write.
- Preserve the existing flush barrier and retain text when saving fails.

Regression case: start without preparation, edit an X post or pending link, leave preparation, and assert that the correct draft shows the X badge immediately. Cover both returning to editing and leaving/reentering Drafts. Cover failed saving and completion as well.

### F3 — A stored image result does not prove that upload copies exist

Evidence: `src/renderer/publishing/JuejinImages.tsx:40-43`, `:55-61`; `src-tauri/src/prepared_images.rs:112-144`.

The new mount effect marks preparation ready when saved image results are all ready for the revision. The native command persists those results before creating upload copies. Creating or writing the upload folder can still fail, and that failure is returned as a transient warning. The first attempt correctly shows attention, but remounting the panel loses the warning and marks the step complete despite missing upload copies.

Required behavior:

- Distinguish images stored with the draft from upload copies successfully prepared on disk.
- On resume, verify or rebuild copies before claiming that preparation is complete; alternatively retain a clear unconfirmed state until the user rechecks.
- Do not erase an export failure merely by switching platforms or reopening preparation.
- Keep the distinction between local preparation and actual upload to Juejin.

Regression case: return ready image entries with an upload-copy warning and `folder: false`, then remount or switch X → Juejin. The UI must not claim completion or skip recovery. Verify that a successful retry clears the problem and does not redownload valid local assets unnecessarily.

### F4 — Give the next-step guidance a successful-recording terminal state

Evidence: `src/renderer/PublishWorkspace.tsx:63-65`, `:108-117`; `src/renderer/publishing/nextStep.ts:19-33`; `src/renderer/publishing/RecordLink.tsx`.

After a link is successfully recorded, RecordLink displays success and preparation.finish clears the pending URL. The new next-step helper has no recorded state, so the guidance above falls back to publishing or returning to record a link. The same screen can therefore show success and instruct the user to repeat the completed workflow.

Required behavior:

- After successful recording, hide the instruction or guide the user to view the record or return to editing.
- Keep copy, browser opening, manual confirmation, and API receipt as distinct outcomes.
- Do not clear a successful result when an auxiliary open/copy/refresh action fails.
- Preserve the official X API unknown-result and duplicate-prevention safeguards.

Regression cases: complete manual recording for Juejin and X without sending real content. Assert that the screen contains no instruction to publish again or record the already recorded link. Cover an auxiliary failure after success.

### F5 — Remove the unavailable update jump target in Electron (P3)

Evidence: `src/renderer/SettingsView.tsx:126-134`; `src/renderer/updates/UpdateSection.tsx`.

The new settings navigation always includes Updates and Maintenance. UpdateSection returns null when the bridge does not support checkUpdate, including the Electron fallback. The resulting button has no target.

Render the shortcut only when the destination exists, or provide an honest supported fallback section. Verify keyboard navigation with an Electron-capability bridge.

### F6 — Make the promised macOS build command executable (P1 delivery blocker)

Evidence: `scripts/build-ui-preview.sh:17` and its generated readme heredoc.

Independently reproduced on the target Mac: `sh scripts/build-ui-preview.sh` exits at its first progress message with `ID�: unbound variable`. Under the host's system `sh` and locale, an unbraced variable immediately followed by Chinese punctuation is parsed incorrectly. The minimal expression `echo "$ID）"` fails under `set -u`, while `echo "${ID}）"` succeeds. The heredoc also places unbraced variables immediately beside Chinese punctuation.

Use braced parameter expansion consistently at text boundaries, and execute the exact documented command on macOS. A syntax-only shell check is not sufficient. Verify the final generated readme as well as construction of the bundle, isolated data, and retention of the previous preview. Do not change locale globally as a workaround.

The reviewer used the equivalent explicit Tauri command to continue preview verification; that does not make the original script pass. Correct F6 before claiming the one-command delivery is complete.

## Implementation boundaries

- Keep the current user-facing language, design tokens, Markdown rendering, platform guards, and data format.
- Preserve all unrelated edits, original design references, earlier preview bundles, and Electron fallback.
- Avoid broad rewrites and schema changes. If native support is necessary for F3, keep the contract narrow and test it.
- Never reset or overwrite the dirty working tree. Any commits must include only the reviewed task's files and explicitly selected documentation.
- Use synthetic data in an isolated profile. Do not publish posts, authorize accounts, install production updates, or copy personal data into tests.
- Do not push, merge, release, or replace the installed application as part of this follow-up.

## Verification and delivery

Add tests that exercise the actual component/state transitions above, not only pure helpers with already-correct input. Clearly label mocks and injected failures.

Run the relevant existing checks: type checking, Node tests, frontend build, Electron build, source audit, and packaged Tauri smoke. If native contracts change, run Rust and data-parity checks. Preserve test logs and distinguish native evidence from browser-only evidence.

Recheck the four destinations and publishing at 1440×900, 1180×800, and 800×620, including nearby layout breakpoints. Verify that the fixes retain focus, input, and note text across navigation and resizing.

Build a separate preview with an independent identifier and data directory. Retain the previous preview before staging a replacement. Do not call the candidate accepted merely because it builds.

Deliver a concise Simplified Chinese report with each finding's disposition, actual commands and results, preview location, remaining limitations, and before/after evidence where relevant.

## Independent review verification

- Node tests: 71 passed, 0 failed on macOS.
- Frontend type check/build and Electron build: passed on macOS. Vite reports large chunks; this is a warning, not a failed build.
- `git diff --check`: passed for tracked changes.
- Source structure/path audit: passed, 1120 tracked files. The command needed `env -u GIT_CONFIG_COUNT` to avoid an incomplete inherited Git command-line configuration; no repository configuration was changed. This is not a secret scan.
- Rust library tests on macOS: 68 passed, 0 failed, 4 ignored (two network-dependent checks, the explicit preview seeder, and the explicitly selected signed release installation). The preview seeder was subsequently run separately and passed using only synthetic data.
- Data parity: 14 checks passed with isolated fixtures. This does not assert universal compatibility of arbitrary user databases.
- Packaged native smoke: both redClose and menuQuit passed, including the clipboard check. This uses isolated fixtures and includes mocked platform/update failures; it does not validate real accounts or production updates. The report explicitly does not claim a physical operating-system keyboard-shortcut test.
- No live platform publication, authorization, or online update installation was performed.

## Review completion note

The independent preview was built and ad-hoc signed successfully through the explicit equivalent Tauri build/staging commands. The original build script remains unchanged and still requires F6. The preview is at `release/interaction-preview/内容工作台-交互预览.app`, with identifier `local.contentworkbench.interactionpreview` and its own synthetic-data directory. Native Settings confirmed that the running application uses that isolated directory. The installed release and earlier preview bundles were not replaced.

The native walkthrough reproduced F2: saving a new X preparation and returning to the editor left its pending badge absent; it appeared only after a later workflow refresh. It also reproduced F4: saving a synthetic local X record displayed both the success notice and an instruction to publish and return to record the link again. No copy/open-X/send action was invoked. The preview now contains these additional synthetic test states and is left open on Drafts for evaluation.

The native accessibility tree was readable, but the desktop screenshot API returned only a small distorted window thumbnail. No new full-size native visual screenshot is claimed. The existing Chromium comparison screenshots remain browser-harness evidence; automated native responsive/Markdown checks passed.

Logs and the fresh native/data-parity reports are retained under `artifacts/interaction-review-2026-11-30/`; the previous native report is preserved there as `prior-native-smoke.json`.

Verdict: useful interaction improvements with a launchable isolated candidate; not accepted for merge/release until F1–F6 are addressed and the relevant regressions pass. No application source was edited by this review, and no commit, push, merge, or release was performed.

## Claude execution prompt

Read the applicable repository instructions and this entire document, then complete F1–F6 in the current working tree. Preserve the existing Quiet Paper UI and all working functionality. Implement and test the real state transitions, build an isolated preview, and report actual verification separately from unverified external behavior. Do not stop after a plan, and do not push, merge, or release.
