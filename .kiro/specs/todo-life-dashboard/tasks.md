# Implementation Plan: To-Do List Life Dashboard

## Overview

A fully client-side single-page application built with HTML5, CSS3, and Vanilla JavaScript (ES6+). No build tools, no frameworks, no backend. All state persists in `localStorage`. The implementation follows the module-object pattern inside a single IIFE wrapper in `js/app.js`.

## Tasks

- [x] 1. Project scaffolding — create file structure and HTML skeleton
  - Create `index.html` at project root with `<!DOCTYPE html>`, `<html data-theme="light">`, `<head>` (charset, viewport, title, `<link>` to `css/style.css`), and `<body>` containing the theme-toggle button and a `.dashboard-grid` wrapper with four `<section>` panels: `#greeting-panel`, `#timer-panel`, `#todo-panel`, `#links-panel`
  - Populate each panel section with its full HTML skeleton as defined in the design document (greeting, timer controls + config, todo add-form + sort-select + `<ul id="task-list">` + empty message, link add-form + `#links-container`)
  - Create empty `css/style.css` and `js/app.js` files in their respective directories
  - Add `<script src="js/app.js" defer></script>` at the bottom of `<head>` and CDN link for fast-check in a `test/` directory (create `test/index.html` stub)
  - _Requirements: 10.1, 11.2_

- [x] 2. CSS — custom properties, layout, theme, responsive breakpoints, touch targets
  - [x] 2.1 Define CSS custom properties and base reset
    - Write `:root` block with all `--color-*`, `--space-*`, `--font-*`, `--radius-*`, `--shadow-*` variables as specified in the design
    - Write `[data-theme="dark"]` block overriding the color variables for dark theme
    - Add a minimal box-sizing reset and base `body` styles using the custom properties
    - _Requirements: 9.2, 9.4, 9.5_
  - [x] 2.2 Implement responsive grid layout and panel cards
    - Write `.dashboard-grid` with `display: grid; grid-template-columns: 1fr` (mobile-first)
    - Add `@media (min-width: 768px)` breakpoint switching to `repeat(2, 1fr)` columns
    - Add `@media (min-width: 1200px)` rule making `#todo-panel` span `grid-column: 1 / -1`
    - Style `.panel` as a card with `background: var(--color-surface)`, border, border-radius, padding, and box-shadow
    - _Requirements: 10.1, 10.2, 10.3, 10.4_
  - [x] 2.3 Style all interactive components (buttons, inputs, checkboxes, task list, links)
    - Style `button`, `input[type="text"]`, `input[type="number"]`, `input[type="url"]`, `select`, and `.error-msg` using custom properties
    - Style `.task-item`, `.task-item.complete` (strikethrough via `text-decoration: line-through`), `.task-checkbox`, `.task-actions`, hidden states (`.hidden`)
    - Style `.quick-link-item`, `.quick-link-btn`, timer display (`#timer-display`), `#timer-complete-msg`
    - Apply `min-width: 44px; min-height: 44px` to all interactive elements inside a `@media (max-width: 767px)` block
    - Style `#theme-toggle-btn`, `aria-live` error spans
    - _Requirements: 2.2, 2.3, 10.2_

- [x] 3. StorageModule — localStorage helpers
  - [x] 3.1 Implement `StorageModule` object in `js/app.js`
    - Write the IIFE wrapper: `(function() { 'use strict'; ... })();`
    - Implement `StorageModule.isAvailable()`: probe with a test write/read/delete using a temp key; return `true`/`false`; catch any exception
    - Implement `StorageModule.save(key, value)`: call `JSON.stringify` then `localStorage.setItem`; catch `SecurityError` and `QuotaExceededError`; return `{ ok: true }` or `{ ok: false, error }`
    - Implement `StorageModule.load(key, fallback)`: call `localStorage.getItem`; if `null` return `fallback`; parse with `JSON.parse`; return `fallback` on any exception
    - _Requirements: 5.5, 11.3_


- [x] 4. StateModule and app bootstrap
  - [x] 4.1 Implement `StateModule` in-memory state object
    - Declare `StateModule` as a plain object with `tasks: []`, `links: []`, `theme: "light"`, `displayName: ""`, `timer: { remaining: 1500, running: false, configured: 1500, intervalId: null }`, `sortOrder: "default"`, `editingTaskId: null`
    - _Requirements: 5.1, 6.1, 9.5_
  - [x] 4.2 Implement `RenderModule.init()` app bootstrap
    - Register `DOMContentLoaded` listener that calls `RenderModule.init()`
    - Inside `init()`: call `ThemeModule.loadSaved()`, check `StorageModule.isAvailable()` and show storage-unavailable banner if `false`, load tasks from `StorageModule.load("tld_tasks", [])` with malformed-data handling, load links, load display name, load timer config, call all render functions, bind all event listeners
    - _Requirements: 5.1, 5.2, 5.3, 9.4, 11.3_

- [x] 5. ThemeModule — apply, toggle, load saved theme
  - [x] 5.1 Implement `ThemeModule`
    - Implement `ThemeModule.applyTheme(theme)`: set `document.documentElement.setAttribute("data-theme", theme)` and update `StateModule.theme`; update the toggle button icon/label to reflect the active theme
    - Implement `ThemeModule.toggle()`: flip `StateModule.theme` between `"light"` and `"dark"`, call `StorageModule.save("tld_theme", newTheme)`, call `applyTheme(newTheme)`
    - Implement `ThemeModule.loadSaved()`: call `StorageModule.load("tld_theme", "light")`; if value is not `"light"` or `"dark"` default to `"light"`; call `applyTheme`
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_
  - [ ]* 5.2 Write property test for ThemeModule
    - **Property 20: Theme toggle is its own inverse**
    - **Validates: Requirements 9.1, 9.2**
    - Assert that toggling twice returns the theme to its original value
    - **Property 21: Invalid theme value in storage defaults to "light"**
    - **Validates: Requirements 9.6**
    - Generate arbitrary strings that are not `"light"` or `"dark"`; assert `ThemeModule.loadSaved` yields `"light"`

- [x] 6. GreetingModule — greeting prefix, clock formatting, tick interval, save name
  - [x] 6.1 Implement `GreetingModule` pure functions
    - Implement `GreetingModule.getGreetingPrefix(hour)`: return `"Good Morning"` for 5–11, `"Good Afternoon"` for 12–17, `"Good Evening"` for 18–21, `"Good Night"` for 22–23 and 0–4
    - Implement `GreetingModule.formatTime(date)`: return zero-padded `"HH:MM:SS"` string
    - Implement `GreetingModule.formatDate(date)`: return human-readable string e.g. `"Monday, July 14, 2025"` using `toLocaleDateString` with `{ weekday: "long", year: "numeric", month: "long", day: "numeric" }`
    - _Requirements: 7.1, 7.2, 7.3_
  - [ ]* 6.2 Write property tests for GreetingModule pure functions
    - **Property 12: Greeting prefix covers all 24 hours without gaps**
    - **Validates: Requirements 7.1**
    - Generate integer hours 0–23; assert exactly one of the four expected strings is returned for each
    - **Property 13: Clock time format is always valid HH:MM:SS**
    - **Validates: Requirements 7.2**
    - Generate arbitrary `Date` objects; assert output matches `/^\d{2}:\d{2}:\d{2}$/` and components are in valid ranges
  - [x] 6.3 Implement `GreetingModule.tick()`, `saveName()`, and start clock interval
    - Implement `tick()`: compute `new Date()`, call `formatTime` and `formatDate`, update `#clock-time` and `#clock-date` text content, recompute greeting text using `getGreetingPrefix` + `StateModule.displayName`, update `#greeting-text`
    - Implement `saveName(value)`: trim value, validate 1–50 chars (show inline error on `#name-error` if invalid), persist with `StorageModule.save("tld_displayName", value)`, update `StateModule.displayName`, call `tick()` to refresh greeting
    - Start `setInterval(GreetingModule.tick, 1000)` inside `RenderModule.init()`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

- [x] 7. TimerModule — countdown logic, format, custom duration
  - [x] 7.1 Implement `TimerModule` core functions
    - Implement `TimerModule.formatRemaining(seconds)`: compute `Math.floor(seconds / 60)` and `seconds % 60`, return zero-padded `"MM:SS"` string
    - Implement `TimerModule.tick()`: decrement `StateModule.timer.remaining`; update `#timer-display` via `formatRemaining`; if `remaining <= 0`, call `TimerModule.pause()`, show `#timer-complete-msg` by removing `hidden` class
    - Implement `TimerModule.start()`: if `StateModule.timer.running === true` do nothing; otherwise set `running = true`, hide `#timer-complete-msg`, store `setInterval(TimerModule.tick, 1000)` in `StateModule.timer.intervalId`
    - Implement `TimerModule.pause()`: `clearInterval(StateModule.timer.intervalId)`, set `running = false`
    - Implement `TimerModule.reset()`: call `pause()`, set `remaining = configured`, update `#timer-display`, hide `#timer-complete-msg`
    - Implement `TimerModule.setDuration(minutes)`: validate 1–60 (show `#timer-duration-error` if invalid), update `StateModule.timer.configured = minutes * 60`, persist to `StorageModule.save("tld_timerConfig", { durationMinutes: minutes })`, call `reset()`
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, C2_
  - [ ]* 7.2 Write property tests for TimerModule
    - **Property 10: Timer display always produces valid MM:SS format**
    - **Validates: Requirements 6.2**
    - Generate integers 0–3600; assert `formatRemaining` output matches `/^\d{2}:\d{2}$/` and values are in range
    - **Property 11: Timer reset always restores to configured duration**
    - **Validates: Requirements 6.5, C2**
    - Generate configured durations 1–60 min; simulate elapsed time; assert `reset()` sets `remaining === configured`


- [x] 8. TaskModule — CRUD, duplicate check, sort
  - [x] 8.1 Implement `TaskModule` core data functions
    - Implement `TaskModule.isDuplicate(title, excludeId)`: iterate `StateModule.tasks`; return `true` if any task (excluding `excludeId`) has `task.title.trim().toLowerCase() === title.trim().toLowerCase()`
    - Implement `TaskModule.createTask(title)`: return `{ id: crypto.randomUUID(), title: title.trim(), completed: false, createdAt: Date.now() }` (provide a manual UUID fallback if `crypto.randomUUID` is unavailable)
    - _Requirements: 1.1, C1_

  - [x] 8.3 Implement `TaskModule.addTask`, `toggleTask`, `deleteTask`
    - Implement `addTask(title)`: validate 1–200 chars, call `isDuplicate`, prepend new task to `StateModule.tasks`, call `StorageModule.save("tld_tasks", StateModule.tasks)`; return `{ ok: true }` or `{ ok: false, reason }`
    - Implement `toggleTask(id)`: find task by id, flip `completed`, call `StorageModule.save`
    - Implement `deleteTask(id)`: filter task out of `StateModule.tasks`, call `StorageModule.save`
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 2.1, 4.2, 5.4_

  - [x] 8.5 Implement `TaskModule.editTask` and `getSortedTasks`
    - Implement `editTask(id, newTitle)`: validate 1–200 chars, call `isDuplicate(newTitle, id)`, find task by id, update `title`, call `StorageModule.save`; return `{ ok: true }` or `{ ok: false, reason }`
    - Implement `getSortedTasks()`: create shallow copy of `StateModule.tasks`; switch on `StateModule.sortOrder`; apply `.sort()` comparator for `"az"`, `"za"`, `"incomplete"`, `"complete"`; for `"default"` sort by `createdAt` descending; return sorted copy without mutating `StateModule.tasks`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, C3.1, C3.2_


- [x] 9. QuickLinksModule — add, delete, URL validation
  - [x] 9.1 Implement `QuickLinksModule`
    - Implement `isValidUrl(str)`: wrap `new URL(str)` in try/catch; return `true` if it resolves without error, `false` otherwise
    - Implement `addLink(label, url)`: validate label 1–50 chars, call `isValidUrl`; create `{ id: crypto.randomUUID(), label: label.trim(), url }` object; push to `StateModule.links`; call `StorageModule.save("tld_links", StateModule.links)`; return `{ ok: true }` or `{ ok: false, reason }`
    - Implement `deleteLink(id)`: filter link out of `StateModule.links`, call `StorageModule.save`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.7_

- [x] 10. RenderModule — DOM rendering and event binding
  - [x] 10.1 Implement greeting and timer render functions + event bindings
    - Implement `RenderModule.renderGreeting()`: read `StateModule.displayName`, call `GreetingModule.getGreetingPrefix(new Date().getHours())`, compose greeting string, set `#greeting-text` text content
    - Implement `RenderModule.renderTimer()`: set `#timer-display` to `TimerModule.formatRemaining(StateModule.timer.remaining)`
    - Bind `#name-save-btn` click → call `GreetingModule.saveName(#name-input.value)`, re-render greeting
    - Bind `#timer-start-btn` → `TimerModule.start()`, bind `#timer-stop-btn` → `TimerModule.pause()`, bind `#timer-reset-btn` → `TimerModule.reset()`
    - Bind `#timer-duration-save-btn` → `TimerModule.setDuration(parseInt(#timer-duration-input.value))`
    - Bind `#theme-toggle-btn` → `ThemeModule.toggle()`
    - _Requirements: 7.1, 7.4, 7.6, 6.1, 6.3, 6.4, 6.5, 9.1_
  - [x] 10.2 Implement `RenderModule.renderTaskList()` and task event bindings
    - Implement `renderTaskList()`: call `TaskModule.getSortedTasks()`, build task `<li>` elements (using the HTML template from the design), set `data-id`, toggle `.complete` class, set checkbox `checked` state, show/hide `#task-empty-msg`, replace `#task-list` contents
    - Bind `#task-add-btn` click (and Enter keypress on `#task-input`) → call `TaskModule.addTask`, show `#task-add-error` on failure, call `renderTaskList()` on success
    - Bind `#task-list` delegated click events for `.task-checkbox`, `.task-edit-btn`, `.task-save-btn`, `.task-cancel-btn`, `.task-delete-btn` (use `window.confirm` for delete, enforce single-edit-mode via `StateModule.editingTaskId`)
    - Bind `#sort-select` change → update `StateModule.sortOrder`, call `renderTaskList()`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 3.5, 4.1, 4.2, 4.3, 4.4, 5.2, C1, C3_
  - [x] 10.3 Implement `RenderModule.renderQuickLinks()` and link event bindings
    - Implement `renderQuickLinks()`: iterate `StateModule.links`, build `.quick-link-item` elements (anchor + delete button per the design), replace `#links-container` contents; show empty-state message if list is empty
    - Bind `#link-add-btn` click → validate via `QuickLinksModule.addLink`, show `#link-add-error` on failure, call `renderQuickLinks()` on success
    - Bind `#links-container` delegated click on `.link-delete-btn` → call `QuickLinksModule.deleteLink`, call `renderQuickLinks()`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6_

- [x] 11. Challenge features — custom timer duration, duplicate prevention, sort tasks
  - [x] 11.1 Wire custom timer duration UI
    - Ensure `TimerModule.setDuration` is called from `#timer-duration-save-btn` click handler (already bound in 10.1); load saved `tld_timerConfig` in `RenderModule.init()` and call `TimerModule.setDuration(config.durationMinutes)` to restore configured duration on reload; update `#timer-duration-input` value to reflect loaded config
    - _Requirements: C2, 6.5_
  - [x] 11.2 Verify duplicate prevention and sort are active end-to-end
    - Confirm `TaskModule.addTask` and `TaskModule.editTask` both call `isDuplicate` and surface the inline error message on `#task-add-error` / `.task-edit-error` respectively
    - Confirm `#sort-select` change event updates `StateModule.sortOrder` and triggers `renderTaskList()`, which calls `getSortedTasks()` for the sorted view
    - _Requirements: C1, C3.1, C3.2, C3.3_

- [x] 12. Error handling — localStorage unavailability and malformed data
  - [x] 12.1 Implement and wire all error-handling paths
    - In `RenderModule.init()`: call `StorageModule.isAvailable()`; if `false`, render a top-level banner ("Storage unavailable – data will not be saved.") and skip all localStorage reads/writes
    - In `StorageModule.save()`: if `setItem` throws, return `{ ok: false }`; callers (`addTask`, `toggleTask`, `editTask`, `deleteTask`, `addLink`, `deleteLink`, `saveName`) must check the return value and display the appropriate inline error message on failure, and roll back any state mutation
    - In `RenderModule.init()`: wrap `StorageModule.load("tld_tasks", [])` result in a validation check — verify it is an array and each element has `id`, `title` (string), `completed` (boolean), `createdAt` (number); if invalid, reset to `[]` and show a banner ("Saved tasks could not be loaded. Starting fresh.")
    - Apply the same malformed-data validation for `tld_links` (array of `{ id, label, url }`)
    - _Requirements: 1.5, 2.5, 4.5, 5.3, 5.4, 8.7, 11.3, 11.4_

- [x] 13. Accessibility — aria-live regions, keyboard navigation, touch targets
  - [x] 13.1 Implement accessibility attributes and keyboard navigation
    - Verify all `<span class="error-msg">` elements have `aria-live="polite"` (already in HTML skeleton from task 1; confirm none were missed)
    - Add `aria-label` attributes to all icon-only buttons (edit ✎, save ✔, cancel ✕, delete 🗑, theme toggle, link delete) as specified in the design HTML snippets
    - Add `aria-label="Task list"` to `<ul id="task-list">` and `aria-label="Quick links"` to `#links-container`
    - Implement keyboard handler on each task `<li>` edit input: `Enter` key triggers save, `Escape` key triggers cancel (call the same cancel logic as `.task-cancel-btn` click)
    - Implement keyboard handler on `#name-input`: `Enter` key triggers `#name-save-btn` click
    - Ensure focus is moved to the task title input when edit mode is activated (`editInput.focus()`)
    - Confirm all `.task-checkbox` inputs are keyboard-operable (native checkbox handles Space/Enter by default)
    - _Requirements: 10.2, 11.1_


## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP delivery
- The project must remain a three-file deliverable (`index.html`, `css/style.css`, `js/app.js`) — no build step, no bundler
- All module objects are declared inside a single top-level IIFE in `app.js` to avoid polluting the global scope and to remain compatible with `file://` loading
- Property tests live in `test/index.html` (a standalone test page loading fast-check from CDN) and target only pure functions
- `crypto.randomUUID()` requires a secure context (`https://` or `localhost`); a manual UUID fallback (`Math.random`-based) should be provided for `file://` use
- Each task references specific requirements for full traceability
- Checkpoints ensure incremental validation at logical seams

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "4.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "3.2", "3.3", "4.2", "5.1"] },
    { "id": 3, "tasks": ["5.2", "6.1"] },
    { "id": 4, "tasks": ["6.2", "6.3", "7.1", "8.1"] },
    { "id": 5, "tasks": ["6.4", "7.2", "8.2", "8.3", "9.1"] },
    { "id": 6, "tasks": ["8.4", "8.5", "9.2"] },
    { "id": 7, "tasks": ["8.6", "10.1"] },
    { "id": 8, "tasks": ["10.2", "10.3"] },
    { "id": 9, "tasks": ["11.1", "11.2", "12.1"] },
    { "id": 10, "tasks": ["13.1"] }
  ]
}
```
