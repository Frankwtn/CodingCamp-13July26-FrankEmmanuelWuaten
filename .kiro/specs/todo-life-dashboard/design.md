# Design Document: To-Do List Life Dashboard

## Overview

The To-Do List Life Dashboard is a fully client-side single-page application (SPA) with no build step, no framework, and no backend. It runs entirely in the browser using HTML5, CSS3, and ES6+ Vanilla JavaScript. All state is persisted in the browser's `localStorage` API.

The application presents four distinct functional panels on a single page:

- **Greeting / Clock Panel** — personalized greeting, live clock, date, and display name setting
- **Focus Timer Panel** — countdown timer with start/pause/reset and optional custom duration
- **To-Do List Panel** — full task lifecycle (add, edit, delete, complete) with duplicate prevention and sorting
- **Quick Links Panel** — saved URL shortcuts that open in new tabs

A theme toggle (light/dark) applies globally. The layout is responsive from 320 px to 1920 px via CSS Grid with a media-query breakpoint at 768 px.

### Key Design Decisions

1. **No framework, no build step** — keeps the deliverable to three files (`index.html`, `css/style.css`, `js/app.js`) and removes all tooling complexity.
2. **Module pattern inside a single JS file** — namespaced IIFE-style objects group related functions, giving logical separation without ES Modules (which would require a server or bundler for `file://` compatibility).
3. **localStorage as the sole data layer** — all reads happen at startup; all writes happen immediately after every mutation, keeping the in-memory state and persisted state in sync.
4. **Sorted view is derived, never stored** — sorting (Challenge C3) operates on a shallow copy of the in-memory array and only affects the DOM render, leaving localStorage order unchanged.
5. **Inline validation only** — no modal dialogs for validation errors; inline messages appear adjacent to the relevant input and auto-clear on the next valid interaction.

---

## Architecture

### File / Folder Structure

```
project-root/
├── index.html          # Single HTML document; all markup lives here
├── css/
│   └── style.css       # All styles, custom properties, and media queries
└── js/
    └── app.js          # All application logic, organized by module object
```

### Module Topology (inside `app.js`)

```
app.js
│
├── StorageModule       — localStorage read/write helpers
├── StateModule         — in-memory state (tasks, links, theme, name, timer)
├── TaskModule          — task CRUD, duplicate detection, sort logic
├── TimerModule         — countdown logic, interval management
├── GreetingModule      — greeting text, clock/date rendering
├── QuickLinksModule    — link CRUD
├── ThemeModule         — theme toggling and persistence
└── RenderModule        — all DOM manipulation and event binding
    └── init()          — entry point called on DOMContentLoaded
```

Each module is a plain object literal (`const XModule = { ... }`) declared at the top level of the IIFE wrapper. Modules call each other; `RenderModule` is the primary orchestrator that reads state and writes DOM.

### Data Flow

```
User action
    │
    ▼
RenderModule (event handler)
    │
    ├─► TaskModule / TimerModule / QuickLinksModule / ThemeModule / GreetingModule
    │        (mutate StateModule)
    │
    ├─► StorageModule.save(key, value)
    │
    └─► RenderModule.renderXxx()  (re-render affected panel)
```

---

## Components and Interfaces

### 1. Greeting / Clock Panel

**HTML structure:**
```html
<section id="greeting-panel" class="panel">
  <h1 id="greeting-text"></h1>         <!-- e.g. "Good Morning, Alex!" -->
  <p  id="clock-time"></p>             <!-- HH:MM:SS -->
  <p  id="clock-date"></p>             <!-- Monday, July 14, 2025 -->
  <div class="name-form">
    <input id="name-input" type="text" maxlength="50" placeholder="Your name">
    <button id="name-save-btn">Save</button>
    <span  id="name-error" class="error-msg" aria-live="polite"></span>
  </div>
</section>
```

**Behavior:**
- On load: read `displayName` from localStorage → compute greeting → render.
- `setInterval` at 1 000 ms updates `#clock-time` and recomputes greeting text each tick (handles midnight / hour transitions automatically).
- Date string (`#clock-date`) is regenerated each tick; since it only changes once per day the cost is negligible.
- Save button validates 1–50 chars, persists to localStorage, updates greeting immediately.

**Functions (GreetingModule):**
- `getGreetingPrefix(hour)` → `"Good Morning"` | `"Good Afternoon"` | `"Good Evening"` | `"Good Night"`
- `formatTime(date)` → `"HH:MM:SS"` string
- `formatDate(date)` → `"Weekday, Month DD, YYYY"` string
- `tick()` → called by interval; updates `#clock-time`, `#clock-date`, `#greeting-text`
- `saveName(value)` → validates, persists, re-renders greeting

---

### 2. Focus Timer Panel

**HTML structure:**
```html
<section id="timer-panel" class="panel">
  <div id="timer-display">25:00</div>
  <div class="timer-controls">
    <button id="timer-start-btn">Start</button>
    <button id="timer-stop-btn">Pause</button>
    <button id="timer-reset-btn">Reset</button>
  </div>
  <div id="timer-complete-msg" class="hidden">Session complete!</div>
  <!-- Challenge: custom duration -->
  <div class="timer-config">
    <label for="timer-duration-input">Duration (min):</label>
    <input id="timer-duration-input" type="number" min="1" max="60" value="25">
    <button id="timer-duration-save-btn">Set</button>
    <span  id="timer-duration-error" class="error-msg" aria-live="polite"></span>
  </div>
</section>
```

**Behavior:**
- State: `{ remaining: 1500, running: false, configured: 1500 }` held in `StateModule.timer`.
- Start button: ignored if `running === true`; otherwise sets `running = true`, stores `setInterval` reference.
- Pause button: clears interval, sets `running = false`, preserves `remaining`.
- Reset button: clears interval, sets `running = false`, `remaining = configured`, updates display.
- Each tick: decrement `remaining`; if `0`, clear interval, show `#timer-complete-msg`.
- Challenge: duration input validates 1–60, saves to localStorage under `timerConfig` key, updates `StateModule.timer.configured`.

**Functions (TimerModule):**
- `start()`, `pause()`, `reset()`, `tick()`
- `setDuration(minutes)` → validates, persists, updates state
- `formatRemaining(seconds)` → `"MM:SS"` string

---

### 3. To-Do List Panel

**HTML structure:**
```html
<section id="todo-panel" class="panel">
  <div class="todo-add-form">
    <input id="task-input" type="text" maxlength="200" placeholder="New task…">
    <button id="task-add-btn">Add</button>
    <span  id="task-add-error" class="error-msg" aria-live="polite"></span>
  </div>
  <!-- Challenge: sort controls -->
  <div class="sort-controls">
    <select id="sort-select">
      <option value="default">Default (newest first)</option>
      <option value="az">Name A–Z</option>
      <option value="za">Name Z–A</option>
      <option value="incomplete">Incomplete First</option>
      <option value="complete">Complete First</option>
    </select>
  </div>
  <ul id="task-list" aria-label="Task list"></ul>
  <p id="task-empty-msg" class="hidden">No tasks yet. Add one above!</p>
</section>
```

**Each task item rendered as:**
```html
<li data-id="<uuid>" class="task-item [complete]">
  <input type="checkbox" class="task-checkbox" [checked]>
  <span  class="task-title"></span>
  <input type="text" class="task-edit-input hidden" maxlength="200">
  <div   class="task-actions">
    <button class="task-edit-btn"   aria-label="Edit task">✎</button>
    <button class="task-save-btn   hidden" aria-label="Save edit">✔</button>
    <button class="task-cancel-btn hidden" aria-label="Cancel edit">✕</button>
    <button class="task-delete-btn" aria-label="Delete task">🗑</button>
  </div>
  <span class="task-edit-error error-msg" aria-live="polite"></span>
</li>
```

**Behavior:**
- Add: validate length (1–200), check duplicate (case-insensitive), prepend to array, persist, re-render.
- Toggle: flip `completed` boolean, persist, update class/checkbox.
- Edit: swap title span ↔ edit input; lock other edits (only one edit mode at a time); validate on save.
- Delete: `window.confirm()` prompt → remove from array, persist, re-render.
- Sort: `StateModule.sortOrder` drives a derived sorted copy for rendering; does not mutate the stored array.

**Functions (TaskModule):**
- `createTask(title)` → `Task` object with generated UUID
- `addTask(title)` → validates, duplicate check, mutates state, persists
- `toggleTask(id)` → flips completion, persists
- `editTask(id, newTitle)` → validates, duplicate check (excluding self), mutates, persists
- `deleteTask(id)` → removes from array, persists
- `getSortedTasks()` → returns a sorted shallow copy based on `StateModule.sortOrder`
- `isDuplicate(title, excludeId?)` → case-insensitive title match

---

### 4. Quick Links Panel

**HTML structure:**
```html
<section id="links-panel" class="panel">
  <div class="link-add-form">
    <input id="link-label-input" type="text"  maxlength="50"  placeholder="Label">
    <input id="link-url-input"   type="url"   placeholder="https://…">
    <button id="link-add-btn">Add Link</button>
    <span  id="link-add-error" class="error-msg" aria-live="polite"></span>
  </div>
  <div id="links-container"></div>
</section>
```

**Each link rendered as:**
```html
<div class="quick-link-item" data-id="<uuid>">
  <a href="<url>" target="_blank" rel="noopener noreferrer" class="quick-link-btn">
    <label>Label</label>
  </a>
  <button class="link-delete-btn" aria-label="Delete link">✕</button>
</div>
```

**Behavior:**
- Add: validate label 1–50 chars, validate URL via `new URL()` constructor → append to array, persist, re-render.
- Open: native anchor `target="_blank"` with `rel="noopener noreferrer"` for security.
- Delete: remove from array, persist, re-render (no confirmation needed — links are easily re-added).

**Functions (QuickLinksModule):**
- `addLink(label, url)` → validates, creates `QuickLink`, persists
- `deleteLink(id)` → removes, persists
- `isValidUrl(str)` → wraps `new URL()` in try/catch

---

### 5. Theme Module

**Functions (ThemeModule):**
- `applyTheme(theme)` → sets `data-theme` attribute on `<html>` element
- `toggle()` → flips between `"light"` and `"dark"`, persists, applies
- `loadSaved()` → reads key from localStorage, validates (`"light"` | `"dark"`), defaults to `"light"`

**HTML toggle:**
```html
<button id="theme-toggle-btn" aria-label="Toggle theme">🌙 / ☀️</button>
```

---

### 6. Storage Module

All localStorage interaction is funneled through this module so error handling is centralized.

**Functions (StorageModule):**
- `save(key, value)` → `JSON.stringify` + `localStorage.setItem`, catches `SecurityError` / `QuotaExceededError`
- `load(key, fallback)` → `localStorage.getItem` + `JSON.parse`, returns `fallback` on any error
- `isAvailable()` → probes localStorage with a test write/read/delete; returns boolean

---

## Data Models

All data is stored as JSON strings in `localStorage`. Keys are prefixed `tld_` to avoid collisions.

### localStorage Keys

| Key | Type | Description |
|-----|------|-------------|
| `tld_tasks` | `Task[]` | Ordered array of task objects |
| `tld_links` | `QuickLink[]` | Ordered array of quick-link objects |
| `tld_theme` | `"light" \| "dark"` | Active theme name |
| `tld_displayName` | `string` | User's display name (1–50 chars) |
| `tld_timerConfig` | `TimerConfig` | Timer configuration object |

---

### Task Object

```typescript
interface Task {
  id: string;           // UUID v4 (crypto.randomUUID() or manual fallback)
  title: string;        // 1–200 characters; trimmed before storage
  completed: boolean;   // false on creation
  createdAt: number;    // Date.now() timestamp (ms since epoch)
}
```

Example:
```json
{
  "id": "a3f1b2c4-...",
  "title": "Buy groceries",
  "completed": false,
  "createdAt": 1720958400000
}
```

---

### QuickLink Object

```typescript
interface QuickLink {
  id: string;     // UUID v4
  label: string;  // 1–50 characters; trimmed before storage
  url: string;    // Valid URL string; stored as-is after URL() validation
}
```

Example:
```json
{
  "id": "d9e8f7a6-...",
  "label": "GitHub",
  "url": "https://github.com"
}
```

---

### TimerConfig Object

```typescript
interface TimerConfig {
  durationMinutes: number;  // 1–60; defaults to 25
}
```

Example:
```json
{ "durationMinutes": 25 }
```

---

### In-Memory Application State (`StateModule`)

```javascript
const StateModule = {
  tasks:       [],        // Task[]
  links:       [],        // QuickLink[]
  theme:       "light",   // "light" | "dark"
  displayName: "",        // string
  timer: {
    remaining:  1500,     // seconds left in current countdown
    running:    false,    // is the interval active?
    configured: 1500,     // seconds for configured duration
    intervalId: null,     // setInterval handle
  },
  sortOrder:   "default", // "default" | "az" | "za" | "incomplete" | "complete"
  editingTaskId: null,    // id of task currently in edit mode, or null
};
```

---

## CSS Architecture

### Custom Properties (defined on `:root` and `[data-theme="dark"]`)

```css
:root {
  /* Light theme (default) */
  --color-bg:           #f8f9fa;
  --color-surface:      #ffffff;
  --color-border:       #dee2e6;
  --color-text-primary: #212529;
  --color-text-muted:   #6c757d;
  --color-accent:       #4361ee;
  --color-accent-hover: #3a56d4;
  --color-complete:     #adb5bd;
  --color-error:        #e63946;
  --color-success:      #2dc653;

  /* Spacing */
  --space-xs:  4px;
  --space-sm:  8px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 32px;

  /* Typography */
  --font-family: 'Segoe UI', system-ui, sans-serif;
  --font-size-sm:  0.875rem;
  --font-size-md:  1rem;
  --font-size-lg:  1.25rem;
  --font-size-xl:  2rem;

  /* Radii / shadows */
  --radius-sm: 4px;
  --radius-md: 8px;
  --shadow-card: 0 2px 8px rgba(0,0,0,0.08);
}

[data-theme="dark"] {
  --color-bg:           #121212;
  --color-surface:      #1e1e1e;
  --color-border:       #333333;
  --color-text-primary: #e9ecef;
  --color-text-muted:   #9ca3af;
  --color-accent:       #738bff;
  --color-accent-hover: #8fa0ff;
  --color-complete:     #555555;
}
```

### Layout

```css
/* Mobile-first base: single column */
.dashboard-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-lg);
  padding: var(--space-md);
}

/* ≥768px: 2-column grid */
@media (min-width: 768px) {
  .dashboard-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* ≥1200px: 2-column with wider task panel spanning full width on row 2 */
@media (min-width: 1200px) {
  .dashboard-grid {
    grid-template-columns: 1fr 1fr;
  }
  #todo-panel {
    grid-column: 1 / -1;  /* full width on larger screens */
  }
}
```

### Touch Targets

All interactive elements (buttons, checkboxes, anchors) receive `min-width: 44px; min-height: 44px` on mobile (`max-width: 767px`) to satisfy Requirement 10.2.

---

## Error Handling

| Scenario | User-facing message | Behavior |
|---|---|---|
| `localStorage` unavailable on load | Banner: "Storage unavailable – data will not be saved." | App runs in non-persistent mode |
| `localStorage` unavailable on write | Inline: "Could not save. Storage may be full or blocked." | State mutation is rolled back |
| Malformed JSON in `tld_tasks` | Banner: "Saved tasks could not be loaded. Starting fresh." | Empty task list rendered |
| Task title empty or >200 chars | Inline near input: "Title must be 1–200 characters." | Task not added/saved |
| Duplicate task title | Inline near input: "A task with this title already exists." | Task not added/saved |
| Display name empty or >50 chars | Inline near input: "Name must be 1–50 characters." | Previous name preserved |
| Quick link label invalid | Inline near input: "Label must be 1–50 characters." | Link not added |
| Quick link URL invalid | Inline near input: "Please enter a valid URL (e.g. https://…)." | Link not added |
| Timer duration out of 1–60 range | Inline near input: "Duration must be between 1 and 60 minutes." | Duration not changed |
| Invalid theme in localStorage | Silent fallback to `"light"` | No user message needed |

All inline error messages use `aria-live="polite"` so screen readers announce them without interrupting.

---

## Testing Strategy

This is a client-side Vanilla JS project with no build tooling. Testing uses the following approach:

### Unit / Property-Based Tests

- **Framework**: [fast-check](https://github.com/dubzzz/fast-check) loaded via CDN in a dedicated `test/` page, or via a minimal Node.js test harness for pure functions.
- **Targets**: All pure functions — `TaskModule`, `TimerModule.formatRemaining`, `GreetingModule.getGreetingPrefix`, `GreetingModule.formatTime`, `GreetingModule.formatDate`, `QuickLinksModule.isValidUrl`, `StorageModule` (with a mocked localStorage).
- **Minimum iterations**: 100 runs per property test.
- **Tag format**: `// Feature: todo-life-dashboard, Property N: <property text>`

### Integration / Manual Tests

- Load the `index.html` in Chrome, Firefox, Edge, and Safari (latest stable).
- Verify panel layout at 320 px, 768 px, 1280 px, and 1920 px viewport widths.
- Verify `localStorage` read/write across page reloads.
- Simulate `localStorage` unavailability by wrapping `localStorage.setItem` in a throwing stub.

### Accessibility

- Run axe DevTools on the rendered page.
- Keyboard-navigate all interactive elements: tab order, Enter/Space activation, Escape for cancel-edit.
- Verify `aria-live` regions announce validation messages.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Task list grows on valid addition

*For any* task list and any non-empty title string of 1–200 characters, adding that task must increase the length of the task list by exactly one and the new task must appear as the first element.

**Validates: Requirements 1.1**

---

### Property 2: Invalid title is rejected on add or edit

*For any* title string that is either empty, composed entirely of whitespace, or longer than 200 characters, attempting to add or save-edit a task with that title must leave the task list unchanged (no task added, no task mutated).

**Validates: Requirements 1.2, 3.3**

---

### Property 3: Duplicate title is rejected (case-insensitive)

*For any* task list containing at least one task, if the user submits a new title that matches any existing task title when both are lower-cased and trimmed, the submission must be rejected and the task list must remain unchanged. On edit, the comparison must exclude the task being edited.

**Validates: Requirements C1 (Req 1 Challenge), C1 (Req 3 Challenge)**

---

### Property 4: Task completion toggle is its own inverse

*For any* task in any completion state, toggling completion twice in succession must return the task to its original completion state (round-trip / involution).

**Validates: Requirements 2.1**

---

### Property 5: Completion status is accurately reflected in rendered output

*For any* task, if `completed === true` then the rendered list item must carry the completed CSS class (and strikethrough styling); if `completed === false` the class must be absent.

**Validates: Requirements 2.2, 2.3**

---

### Property 6: Task deletion removes the task and only that task

*For any* task list and any task ID present in that list, confirming deletion must result in a list that does not contain that ID and whose length is exactly one less than before.

**Validates: Requirements 4.2**

---

### Property 7: Cancelled deletion leaves task list unchanged

*For any* task list, cancelling a deletion confirmation must leave the task list identical to its state before the prompt was shown (invariant under cancel).

**Validates: Requirements 4.3**

---

### Property 8: Task list serialization round-trip

*For any* valid array of Task objects, serializing the array to JSON and then deserializing it must produce an array that is structurally equal to the original (same length, same IDs, same titles, same completion states, same timestamps).

**Validates: Requirements 5.6**

---

### Property 9: Malformed storage data falls back to empty list

*For any* string stored under `tld_tasks` that is not valid JSON or does not conform to the `Task[]` schema, loading the task list must return an empty array rather than throwing an error.

**Validates: Requirements 5.3**

---

### Property 10: Timer display always produces valid MM:SS format

*For any* integer value of remaining seconds in the range [0, 3600], `TimerModule.formatRemaining` must return a string matching the pattern `MM:SS` where MM is a zero-padded two-digit minutes component and SS is a zero-padded two-digit seconds component.

**Validates: Requirements 6.2**

---

### Property 11: Timer reset always restores to configured duration

*For any* configured duration value in the range [1, 60] minutes, calling reset must set remaining to exactly `configuredDurationMinutes × 60` seconds, regardless of how much time had elapsed before the reset.

**Validates: Requirements 6.5, C2 (Req 6 Challenge)**

---

### Property 12: Greeting prefix covers all 24 hours without gaps

*For any* integer hour value in [0, 23], `GreetingModule.getGreetingPrefix` must return exactly one of `"Good Morning"`, `"Good Afternoon"`, `"Good Evening"`, or `"Good Night"` according to the specified bands, with no hour left unhandled.

**Validates: Requirements 7.1**

---

### Property 13: Clock time format is always valid HH:MM:SS

*For any* Date object, `GreetingModule.formatTime` must return a string matching `HH:MM:SS` where all components are zero-padded to two digits and the values are in valid ranges (HH 00–23, MM 00–59, SS 00–59).

**Validates: Requirements 7.2**

---

### Property 14: Greeting includes display name when set

*For any* display name string of 1–50 characters saved in state, the greeting string produced by the greeting module must contain that display name as a substring.

**Validates: Requirements 7.4**

---

### Property 15: Invalid display name is rejected and previous name is preserved

*For any* previously saved display name, submitting a new name that is either empty or longer than 50 characters must leave the saved display name unchanged.

**Validates: Requirements 7.7**

---

### Property 16: Valid quick link addition grows the link list

*For any* quick-links list and any valid label (1–50 chars) + valid URL pair, adding the link must increase the list length by one and the new link must be present in the list.

**Validates: Requirements 8.1**

---

### Property 17: Invalid quick link label or URL is rejected

*For any* label that is empty or longer than 50 characters, or any URL string that fails the `new URL()` parse, the addition must be rejected and the quick-links list must remain unchanged.

**Validates: Requirements 8.3, 8.4**

---

### Property 18: Quick link deletion removes only that link

*For any* quick-links list and any link ID present in that list, deleting the link must result in a list that does not contain that ID and whose length is exactly one less than before.

**Validates: Requirements 8.5**

---

### Property 19: Quick links serialization round-trip

*For any* valid array of QuickLink objects, serializing to JSON and deserializing must produce a structurally equal array.

**Validates: Requirements 8.6**

---

### Property 20: Theme toggle is its own inverse

*For any* current theme value (`"light"` or `"dark"`), toggling twice must return the theme to its original value, and after each toggle exactly one valid theme class is present on the root element.

**Validates: Requirements 9.1, 9.2**

---

### Property 21: Invalid theme value in storage defaults to "light"

*For any* string stored under the theme key that is not `"light"` or `"dark"`, `ThemeModule.loadSaved` must return `"light"`.

**Validates: Requirements 9.6**

---

### Property 22: Sort order produces a correctly ordered view without mutating storage

*For any* task list and any sort option (`"az"`, `"za"`, `"incomplete"`, `"complete"`, `"default"`), `TaskModule.getSortedTasks` must return a shallow copy that satisfies the sort invariant for that option, and the original task list in `StateModule.tasks` (and in localStorage) must be identical to its pre-sort state.

**Validates: Requirements C3.1, C3.2**

---
