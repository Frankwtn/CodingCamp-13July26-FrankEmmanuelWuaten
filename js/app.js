/* To-Do Life Dashboard app logic */

(function () {
  'use strict';

  // ─── StorageModule ────────────────────────────────────────────────────────
  // All localStorage interaction is funneled through this module so error
  // handling is centralized (Requirements 5.5, 11.3).

  const StorageModule = {

    /**
     * Probes localStorage with a test write/read/delete cycle.
     * Returns true if localStorage is available and functional, false otherwise.
     */
    isAvailable: function () {
      const TEST_KEY = '__tld_test__';
      try {
        localStorage.setItem(TEST_KEY, '1');
        const readBack = localStorage.getItem(TEST_KEY);
        localStorage.removeItem(TEST_KEY);
        return readBack === '1';
      } catch (e) {
        return false;
      }
    },

    /**
     * Serializes `value` to JSON and writes it under `key`.
     * Returns { ok: true } on success.
     * Returns { ok: false, error: <message> } when a SecurityError or
     * QuotaExceededError is thrown (e.g. private-browsing blocks or storage full).
     *
     * @param {string} key
     * @param {*}      value  — any JSON-serializable value
     * @returns {{ ok: boolean, error?: string }}
     */
    save: function (key, value) {
      try {
        const serialized = JSON.stringify(value);
        localStorage.setItem(key, serialized);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e.message };
      }
    },

    /**
     * Reads the value stored under `key` and deserializes it from JSON.
     * Returns `fallback` when the key is absent (null) or when JSON.parse throws.
     * Never throws.
     *
     * @param {string} key
     * @param {*}      fallback  — returned when key is missing or data is malformed
     * @returns {*}
     */
    load: function (key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) {
          return fallback;
        }
        return JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },

  };

  // ─── StateModule ──────────────────────────────────────────────────────────
  // In-memory application state. All modules read from and write to this
  // object; StorageModule syncs it to localStorage after every mutation.
  // Requirements 5.1 (tasks array), 6.1 (timer defaults to 1500 s), 9.5 (theme defaults to "light").

  const StateModule = {
    tasks:        [],       // Task[]       — in-memory task list (Req 5.1)
    links:        [],       // QuickLink[]  — in-memory quick-links list
    theme:        "light",  // "light" | "dark" — defaults to "light" (Req 9.5)
    displayName:  "",       // string       — user's display name
    timer: {
      remaining:  1500,     // seconds left in current countdown (Req 6.1)
      running:    false,    // is the interval active?
      configured: 1500,     // seconds for the configured duration (Req 6.1)
      intervalId: null,     // setInterval handle
    },
    sortOrder:    "default", // "default" | "az" | "za" | "incomplete" | "complete"
    editingTaskId: null,     // id of task currently in edit mode, or null
  };

  // ─── ThemeModule ─────────────────────────────────────────────────────────
  // Handles light/dark theme toggling, persistence, and restoration on load.
  // Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6

  const ThemeModule = {

    /**
     * Applies the given theme by setting the `data-theme` attribute on the
     * root <html> element and updating the toggle button's icon/label to
     * reflect the newly active theme.
     *
     * Light theme active → button shows 🌙 "Switch to dark mode"
     * Dark  theme active → button shows ☀️ "Switch to light mode"
     *
     * Requirements: 9.1, 9.2
     *
     * @param {"light"|"dark"} theme
     */
    applyTheme: function (theme) {
      // Set the data-theme attribute on the root element (Req 9.2)
      document.documentElement.setAttribute('data-theme', theme);

      // Sync in-memory state
      StateModule.theme = theme;

      // Update the toggle button to reflect the active theme (Req 9.1)
      const btn = document.getElementById('theme-toggle-btn');
      if (btn) {
        if (theme === 'dark') {
          btn.textContent = '☀️';
          btn.setAttribute('aria-label', 'Switch to light mode');
        } else {
          btn.textContent = '🌙';
          btn.setAttribute('aria-label', 'Switch to dark mode');
        }
      }
    },

    /**
     * Flips the current theme between "light" and "dark", persists the new
     * value to localStorage, then applies it.
     *
     * Requirements: 9.1, 9.3
     */
    toggle: function () {
      const newTheme = StateModule.theme === 'light' ? 'dark' : 'light';
      StorageModule.save('tld_theme', newTheme); // Req 9.3
      ThemeModule.applyTheme(newTheme);
    },

    /**
     * Reads the saved theme from localStorage. If the stored value is not
     * exactly "light" or "dark", defaults to "light". Then applies the theme.
     *
     * Called during app bootstrap before visible content renders (Req 9.4).
     *
     * Requirements: 9.4, 9.5, 9.6
     */
    loadSaved: function () {
      const saved = StorageModule.load('tld_theme', 'light');
      // Req 9.6: reject any value that is not a valid theme string
      const theme = (saved === 'light' || saved === 'dark') ? saved : 'light';
      ThemeModule.applyTheme(theme);
    },

  };

  // ─── GreetingModule ──────────────────────────────────────────────────────
  // Handles the personalized greeting, live clock, and display name persistence.
  // Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7

  const GreetingModule = {

    /**
     * Maps an hour (0–23) to a greeting prefix string.
     * Bands: 5–11 → "Good Morning", 12–17 → "Good Afternoon",
     *        18–21 → "Good Evening", 22–23 and 0–4 → "Good Night"
     *
     * Requirements: 7.1
     *
     * @param {number} hour  — integer in [0, 23]
     * @returns {string}
     */
    getGreetingPrefix: function (hour) {
      if (hour >= 5 && hour <= 11) return 'Good Morning';
      if (hour >= 12 && hour <= 17) return 'Good Afternoon';
      if (hour >= 18 && hour <= 21) return 'Good Evening';
      return 'Good Night'; // 22–23 and 0–4
    },

    /**
     * Formats a Date object as a zero-padded "HH:MM:SS" string.
     *
     * Requirements: 7.2
     *
     * @param {Date} date
     * @returns {string}  e.g. "09:05:03"
     */
    formatTime: function (date) {
      const hh = String(date.getHours()).padStart(2, '0');
      const mm = String(date.getMinutes()).padStart(2, '0');
      const ss = String(date.getSeconds()).padStart(2, '0');
      return hh + ':' + mm + ':' + ss;
    },

    /**
     * Formats a Date object as a human-readable date string,
     * e.g. "Monday, July 14, 2025".
     *
     * Requirements: 7.3
     *
     * @param {Date} date
     * @returns {string}
     */
    formatDate: function (date) {
      return date.toLocaleDateString('en-US', {
        weekday: 'long',
        year:    'numeric',
        month:   'long',
        day:     'numeric',
      });
    },

    /**
     * Called every second by setInterval. Reads the current time, updates
     * #clock-time, #clock-date, and #greeting-text in the DOM.
     *
     * Requirements: 7.1, 7.2, 7.3, 7.4
     */
    tick: function () {
      const now    = new Date();
      const prefix = GreetingModule.getGreetingPrefix(now.getHours());

      // Update clock time (HH:MM:SS)
      const clockTimeEl = document.getElementById('clock-time');
      if (clockTimeEl) {
        clockTimeEl.textContent = GreetingModule.formatTime(now);
      }

      // Update clock date (human-readable)
      const clockDateEl = document.getElementById('clock-date');
      if (clockDateEl) {
        clockDateEl.textContent = GreetingModule.formatDate(now);
      }

      // Build greeting: "Good Morning, Alex!" or just "Good Morning!"
      const name     = StateModule.displayName;
      const greeting = name.length > 0
        ? prefix + ', ' + name + '!'
        : prefix + '!';

      const greetingEl = document.getElementById('greeting-text');
      if (greetingEl) {
        greetingEl.textContent = greeting;
      }
    },

    /**
     * Validates, persists, and applies a new display name.
     * Shows an inline error on #name-error if validation fails.
     * On success: persists to localStorage, updates StateModule.displayName,
     * and calls tick() to refresh the greeting immediately.
     *
     * Requirements: 7.5, 7.6, 7.7
     *
     * @param {string} value  — raw value from the name input
     */
    saveName: function (value) {
      const trimmed  = value.trim();
      const errorEl  = document.getElementById('name-error');

      // Validate 1–50 characters
      if (trimmed.length < 1 || trimmed.length > 50) {
        if (errorEl) {
          errorEl.textContent = 'Name must be 1\u201350 characters.';
        }
        return;
      }

      // Clear any previous error
      if (errorEl) {
        errorEl.textContent = '';
      }

      // Persist and update state
      StorageModule.save('tld_displayName', trimmed);
      StateModule.displayName = trimmed;

      // Refresh greeting immediately (Req 7.6)
      GreetingModule.tick();
    },

  };

  // ─── TimerModule ─────────────────────────────────────────────────────────
  // Countdown logic, interval management, and custom duration persistence.
  // Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, C2

  const TimerModule = {

    /**
     * Converts a total-seconds value into a zero-padded "MM:SS" string.
     * e.g. formatRemaining(0)    → "00:00"
     *      formatRemaining(1500) → "25:00"
     *      formatRemaining(90)   → "01:30"
     *
     * Requirements: 6.2
     *
     * @param {number} seconds  — integer ≥ 0
     * @returns {string}  "MM:SS"
     */
    formatRemaining: function (seconds) {
      const mm = Math.floor(seconds / 60);
      const ss = seconds % 60;
      return String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
    },

    /**
     * Called every second by the running interval.
     * Decrements remaining time, updates the display, and fires the
     * completion notification when the countdown hits zero.
     *
     * Requirements: 6.2, 6.7
     */
    tick: function () {
      StateModule.timer.remaining -= 1;

      const displayEl = document.getElementById('timer-display');
      if (displayEl) {
        displayEl.textContent = TimerModule.formatRemaining(StateModule.timer.remaining);
      }

      if (StateModule.timer.remaining <= 0) {
        TimerModule.pause();                    // Req 6.7: stop the interval
        const completeEl = document.getElementById('timer-complete-msg');
        if (completeEl) {
          completeEl.classList.remove('hidden'); // Req 6.7: show completion notice
        }
      }
    },

    /**
     * Starts the countdown. Ignored when the timer is already running (Req 6.6).
     * Sets running = true, hides any prior completion message, then stores the
     * interval handle so tick() fires every 1 000 ms.
     *
     * Requirements: 6.1, 6.4, 6.6
     */
    start: function () {
      if (StateModule.timer.running === true) {
        return; // Req 6.6: duplicate start is ignored
      }

      StateModule.timer.running = true;

      // Hide stale completion message when (re-)starting (Req 6.6)
      const completeEl = document.getElementById('timer-complete-msg');
      if (completeEl) {
        completeEl.classList.add('hidden');
      }

      StateModule.timer.intervalId = setInterval(TimerModule.tick, 1000);
    },

    /**
     * Pauses the countdown by clearing the interval and marking the timer
     * as not running. Preserves the remaining time (Req 6.3).
     *
     * Requirements: 6.3
     */
    pause: function () {
      clearInterval(StateModule.timer.intervalId);
      StateModule.timer.running = false;
    },

    /**
     * Stops the countdown, restores remaining time to the configured duration,
     * refreshes the display, and hides the completion message.
     *
     * Requirements: 6.5, C2
     */
    reset: function () {
      TimerModule.pause();
      StateModule.timer.remaining = StateModule.timer.configured;

      const displayEl = document.getElementById('timer-display');
      if (displayEl) {
        displayEl.textContent = TimerModule.formatRemaining(StateModule.timer.remaining);
      }

      const completeEl = document.getElementById('timer-complete-msg');
      if (completeEl) {
        completeEl.classList.add('hidden');
      }
    },

    /**
     * Validates and saves a custom work-session duration in minutes.
     * Valid range: 1–60 (inclusive, finite).
     * On success: persists to localStorage, updates configured + remaining, resets.
     * On failure: writes an error message to #timer-duration-error and returns early.
     *
     * Requirements: C2 (Req 6 Challenge)
     *
     * @param {number} minutes  — desired duration in minutes
     * @returns {{ ok: boolean, reason?: string }}
     */
    setDuration: function (minutes) {
      const errorEl = document.getElementById('timer-duration-error');

      // Validate: must be finite and within [1, 60]
      if (!isFinite(minutes) || minutes < 1 || minutes > 60) {
        if (errorEl) {
          errorEl.textContent = 'Duration must be between 1 and 60 minutes.';
        }
        return { ok: false, reason: 'Duration must be between 1 and 60 minutes.' };
      }

      // Clear any previous error
      if (errorEl) {
        errorEl.textContent = '';
      }

      // Persist and update state
      StateModule.timer.configured = minutes * 60;
      StorageModule.save('tld_timerConfig', { durationMinutes: minutes });

      // Reset the timer to the new duration
      TimerModule.reset();

      return { ok: true };
    },

  };

  // ─── TaskModule ───────────────────────────────────────────────────────────
  // Task CRUD operations, duplicate detection, and sort logic.
  // Requirements: 1.1, 1.2, 1.3, 1.5, 2.1, 3.1, 3.2, 3.3, 3.4, 3.5,
  //               4.2, 5.4, C1, C3.1, C3.2

  /**
   * Generates a UUID v4 string.
   * Uses crypto.randomUUID() when available; falls back to a manual
   * implementation for file:// contexts where the Crypto API may be absent.
   *
   * @returns {string}  UUID v4 string, e.g. "a3f1b2c4-..."
   */
  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    // Manual fallback for file:// context
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      var v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  const TaskModule = {

    /**
     * Checks whether a task with the given title already exists in StateModule.tasks.
     * Comparison is case-insensitive and trims both sides before comparing.
     * The task whose id matches `excludeId` is skipped (used during edit to
     * avoid flagging a task as a duplicate of itself).
     *
     * Requirements: C1
     *
     * @param {string}      title      — title to check
     * @param {string|null} excludeId  — id of the task to exclude (pass null on add)
     * @returns {boolean}
     */
    isDuplicate: function (title, excludeId) {
      const normalized = title.trim().toLowerCase();
      return StateModule.tasks.some(function (task) {
        if (excludeId !== null && excludeId !== undefined && task.id === excludeId) {
          return false; // exclude the task being edited from comparison
        }
        return task.title.trim().toLowerCase() === normalized;
      });
    },

    /**
     * Creates and returns a new Task object. Does NOT add it to state.
     * The title is trimmed before storage.
     *
     * Requirements: 1.1, C1
     *
     * @param {string} title  — already-validated task title
     * @returns {{ id: string, title: string, completed: boolean, createdAt: number }}
     */
    createTask: function (title) {
      return {
        id:        generateId(),
        title:     title.trim(),
        completed: false,
        createdAt: Date.now(),
      };
    },

    /**
     * Validates the title, checks for duplicates, creates a new Task, prepends
     * it to StateModule.tasks, and persists the updated list.
     * If the save fails, the mutation is rolled back (Req 12.1).
     *
     * Returns { ok: true } on success.
     * Returns { ok: false, reason: <message> } on validation, duplicate, or save failure.
     *
     * Requirements: 1.1, 1.2, 1.3, 1.5, 4.2, 5.4, C1
     *
     * @param {string} title  — raw value from the task input
     * @returns {{ ok: boolean, reason?: string }}
     */
    addTask: function (title) {
      const trimmed = title.trim();

      // Validate length: 1–200 characters (Req 1.2)
      if (trimmed.length < 1 || trimmed.length > 200) {
        return { ok: false, reason: 'Title must be 1\u2013200 characters.' };
      }

      // Duplicate check (Challenge C1)
      if (TaskModule.isDuplicate(trimmed, null)) {
        return { ok: false, reason: 'A task with this title already exists.' };
      }

      // Create and prepend the new task (Req 1.1)
      const newTask = TaskModule.createTask(trimmed);
      StateModule.tasks.unshift(newTask);

      // Persist — roll back mutation on failure (Req 12.1)
      const saveResult = StorageModule.save('tld_tasks', StateModule.tasks);
      if (!saveResult.ok) {
        StateModule.tasks.shift(); // roll back the unshift
        return { ok: false, reason: 'Could not save. Storage may be full or blocked.' };
      }

      return { ok: true };
    },

    /**
     * Flips the `completed` boolean on the task with the given id, then persists.
     * If the save fails, the flip is rolled back (Req 12.1).
     * Does nothing if no task with that id is found.
     *
     * Requirements: 2.1, 12.1
     *
     * @param {string} id  — task id
     * @returns {{ ok: boolean, reason?: string }}
     */
    toggleTask: function (id) {
      const task = StateModule.tasks.find(function (t) { return t.id === id; });
      if (!task) return { ok: false, reason: 'Task not found.' };

      // Mutate
      task.completed = !task.completed;

      // Persist — roll back on failure
      const saveResult = StorageModule.save('tld_tasks', StateModule.tasks);
      if (!saveResult.ok) {
        task.completed = !task.completed; // roll back the flip
        return { ok: false, reason: 'Could not save. Storage may be full or blocked.' };
      }

      return { ok: true };
    },

    /**
     * Removes the task with the given id from StateModule.tasks and persists.
     * If the save fails, the deletion is rolled back (Req 12.1).
     * Does nothing if no task with that id is found.
     *
     * Requirements: 4.2, 12.1
     *
     * @param {string} id  — task id
     * @returns {{ ok: boolean, reason?: string }}
     */
    deleteTask: function (id) {
      const previousTasks = StateModule.tasks.slice(); // capture for rollback

      StateModule.tasks = StateModule.tasks.filter(function (t) { return t.id !== id; });

      // Persist — roll back on failure
      const saveResult = StorageModule.save('tld_tasks', StateModule.tasks);
      if (!saveResult.ok) {
        StateModule.tasks = previousTasks; // roll back
        return { ok: false, reason: 'Could not save. Storage may be full or blocked.' };
      }

      return { ok: true };
    },

    /**
     * Validates newTitle, checks for duplicates (excluding the task being edited),
     * updates the task's title, and persists.
     * If the save fails, the title change is rolled back (Req 12.1).
     *
     * Returns { ok: true } on success.
     * Returns { ok: false, reason: <message> } on validation, duplicate, or save failure.
     *
     * Requirements: 3.1, 3.2, 3.3, C1, 12.1
     *
     * @param {string} id        — id of the task to edit
     * @param {string} newTitle  — raw value from the edit input
     * @returns {{ ok: boolean, reason?: string }}
     */
    editTask: function (id, newTitle) {
      const trimmed = newTitle.trim();

      // Validate length: 1–200 characters (Req 3.3)
      if (trimmed.length < 1 || trimmed.length > 200) {
        return { ok: false, reason: 'Title must be 1\u2013200 characters.' };
      }

      // Duplicate check, excluding the task being edited (Challenge C1, Req 3)
      if (TaskModule.isDuplicate(trimmed, id)) {
        return { ok: false, reason: 'A task with this title already exists.' };
      }

      // Find and update the task (Req 3.2)
      const task = StateModule.tasks.find(function (t) { return t.id === id; });
      if (!task) return { ok: false, reason: 'Task not found.' };

      const previousTitle = task.title; // capture for rollback
      task.title = trimmed;

      // Persist — roll back on failure (Req 12.1)
      const saveResult = StorageModule.save('tld_tasks', StateModule.tasks);
      if (!saveResult.ok) {
        task.title = previousTitle; // roll back
        return { ok: false, reason: 'Could not save. Storage may be full or blocked.' };
      }

      return { ok: true };
    },

    /**
     * Returns a shallow copy of StateModule.tasks sorted according to
     * StateModule.sortOrder. Never mutates the original array.
     *
     * Sort options:
     *   "az"         — alphabetical A→Z by title (case-insensitive)
     *   "za"         — alphabetical Z→A by title (case-insensitive)
     *   "incomplete" — incomplete tasks first (completed === false before true)
     *   "complete"   — completed tasks first (completed === true before false)
     *   "default"    — by createdAt descending (newest first)
     *
     * Requirements: C3.1, C3.2, 3.1, 3.2, 3.3, 3.4, 3.5
     *
     * @returns {Array}  sorted shallow copy of StateModule.tasks
     */
    getSortedTasks: function () {
      // Always work on a shallow copy — never mutate StateModule.tasks (C3.1)
      var copy = StateModule.tasks.slice();

      switch (StateModule.sortOrder) {
        case 'az':
          copy.sort(function (a, b) {
            return a.title.toLowerCase().localeCompare(b.title.toLowerCase());
          });
          break;

        case 'za':
          copy.sort(function (a, b) {
            return b.title.toLowerCase().localeCompare(a.title.toLowerCase());
          });
          break;

        case 'incomplete':
          // false (0) before true (1) — incomplete tasks first
          copy.sort(function (a, b) {
            return (a.completed === b.completed) ? 0 : a.completed ? 1 : -1;
          });
          break;

        case 'complete':
          // true (1) before false (0) — completed tasks first
          copy.sort(function (a, b) {
            return (a.completed === b.completed) ? 0 : a.completed ? -1 : 1;
          });
          break;

        case 'default':
        default:
          // Newest first: higher createdAt value comes first
          copy.sort(function (a, b) {
            return b.createdAt - a.createdAt;
          });
          break;
      }

      return copy;
    },

  };

  // ─── QuickLinksModule ────────────────────────────────────────────────────
  // Quick link CRUD: validation, creation, persistence, and deletion.
  // Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.7

  const QuickLinksModule = {

    /**
     * Checks whether `str` is a valid URL by attempting to construct a URL object.
     * Returns true if the URL() constructor succeeds, false if it throws.
     *
     * Requirements: 8.4
     *
     * @param {string} str  — raw URL string to validate
     * @returns {boolean}
     */
    isValidUrl: function (str) {
      try {
        new URL(str);
        return true;
      } catch (e) {
        return false;
      }
    },

    /**
     * Validates the label and URL, creates a new QuickLink object, appends it
     * to StateModule.links, and persists the updated list to localStorage.
     *
     * Validation rules:
     *   - label must be 1–50 characters (after trimming)
     *   - url must pass isValidUrl()
     *
     * If localStorage is unavailable or save fails, the state mutation is rolled
     * back and { ok: false, reason } is returned.
     *
     * Returns { ok: true } on success.
     * Returns { ok: false, reason: <message> } on any failure.
     *
     * Requirements: 8.1, 8.3, 8.4, 8.7
     *
     * @param {string} label  — display label for the link
     * @param {string} url    — URL string for the link
     * @returns {{ ok: boolean, reason?: string }}
     */
    addLink: function (label, url) {
      const trimmedLabel = label.trim();

      // Validate label length: 1–50 characters (Req 8.3)
      if (trimmedLabel.length < 1 || trimmedLabel.length > 50) {
        return { ok: false, reason: 'Label must be 1\u201350 characters.' };
      }

      // Validate URL (Req 8.4)
      if (!QuickLinksModule.isValidUrl(url)) {
        return { ok: false, reason: 'Please enter a valid URL (e.g. https://\u2026).' };
      }

      // Build the new QuickLink object
      const newLink = {
        id:    generateId(),
        label: trimmedLabel,
        url:   url,
      };

      // Mutate state (Req 8.1)
      StateModule.links.push(newLink);

      // Persist — roll back mutation on failure (Req 8.7)
      const saveResult = StorageModule.save('tld_links', StateModule.links);
      if (!saveResult.ok) {
        // Roll back the push
        StateModule.links.pop();
        return { ok: false, reason: 'Could not save. Storage may be full or blocked.' };
      }

      return { ok: true };
    },

    /**
     * Removes the QuickLink with the given id from StateModule.links and persists
     * the updated list. If the save fails, the deletion is rolled back.
     *
     * Does nothing if no link with that id exists.
     *
     * Requirements: 8.5
     *
     * @param {string} id  — id of the QuickLink to remove
     * @returns {{ ok: boolean, reason?: string }}
     */
    deleteLink: function (id) {
      // Capture the original list for rollback
      const previousLinks = StateModule.links.slice();

      // Filter out the target link
      StateModule.links = StateModule.links.filter(function (link) {
        return link.id !== id;
      });

      // Persist — roll back if save fails
      const saveResult = StorageModule.save('tld_links', StateModule.links);
      if (!saveResult.ok) {
        StateModule.links = previousLinks;
        return { ok: false, reason: 'Could not save. Storage may be full or blocked.' };
      }

      return { ok: true };
    },

  };

  // ─── RenderModule ─────────────────────────────────────────────────────────
  // Primary orchestrator: owns all DOM manipulation and event binding.
  // RenderModule.init() is the application entry point, called on DOMContentLoaded.
  // Requirements: 5.1, 5.2, 5.3, 9.4, 11.3

  const RenderModule = {

    /**
     * Shows a dismissible top-level banner message.
     * Appends the banner to <body> so it is always visible regardless of layout.
     *
     * @param {string} message  — text content for the banner
     */
    showBanner: function (message) {
      const existing = document.getElementById('tld-banner');
      if (existing) {
        existing.textContent = message;
        return;
      }
      const banner = document.createElement('div');
      banner.id = 'tld-banner';
      banner.setAttribute('role', 'alert');
      banner.setAttribute('aria-live', 'polite');
      banner.textContent = message;
      banner.style.cssText = [
        'position: fixed',
        'top: 0',
        'left: 0',
        'right: 0',
        'z-index: 9999',
        'padding: 12px 16px',
        'background: var(--color-error, #e63946)',
        'color: #fff',
        'font-size: var(--font-size-md, 1rem)',
        'text-align: center',
      ].join(';');
      document.body.prepend(banner);
    },

    /**
     * Initial render for the greeting panel — delegates to GreetingModule.tick()
     * which sets all three DOM elements (#greeting-text, #clock-time, #clock-date).
     * Called by init() via renderGreeting?.()
     *
     * Requirements: 7.1, 7.2, 7.3, 7.4
     */
    renderGreeting: function () {
      GreetingModule.tick();
    },

    /**
     * Initial render for the timer panel — sets #timer-display to the formatted
     * remaining time so the panel shows the correct value on page load, including
     * any restored custom duration.
     * Called by init() via renderTimer?.()
     *
     * Requirements: 6.1, 6.2, C2
     */
    renderTimer: function () {
      const displayEl = document.getElementById('timer-display');
      if (displayEl) {
        displayEl.textContent = TimerModule.formatRemaining(StateModule.timer.remaining);
      }
    },

    /**
     * Renders the task list by reading the sorted tasks from TaskModule,
     * building <li> elements from the design template, and replacing
     * the #task-list contents. Shows/hides the empty-state message.
     *
     * Requirements: 1.1, 1.4, 2.2, 2.3, 3.1, 5.2, C3
     */
    renderTaskList: function () {
      const listEl     = document.getElementById('task-list');
      const emptyMsgEl = document.getElementById('task-empty-msg');
      if (!listEl) return;

      const tasks = TaskModule.getSortedTasks();

      if (tasks.length === 0) {
        listEl.innerHTML = '';
        if (emptyMsgEl) emptyMsgEl.classList.remove('hidden');
        return;
      }

      if (emptyMsgEl) emptyMsgEl.classList.add('hidden');

      // Build fragment to avoid multiple reflows
      const fragment = document.createDocumentFragment();

      tasks.forEach(function (task) {
        const li = document.createElement('li');
        li.dataset.id = task.id;
        li.className = 'task-item' + (task.completed ? ' complete' : '');

        // Checkbox
        const checkbox = document.createElement('input');
        checkbox.type      = 'checkbox';
        checkbox.className = 'task-checkbox';
        checkbox.checked   = task.completed;
        checkbox.setAttribute('aria-label', 'Mark task complete');

        // Title span
        const titleSpan = document.createElement('span');
        titleSpan.className   = 'task-title';
        titleSpan.textContent = task.title;

        // Edit input (hidden by default)
        const editInput = document.createElement('input');
        editInput.type      = 'text';
        editInput.className = 'task-edit-input hidden';
        editInput.maxLength = 200;
        editInput.value     = task.title;

        // Actions container
        const actions = document.createElement('div');
        actions.className = 'task-actions';

        const editBtn = document.createElement('button');
        editBtn.className   = 'task-edit-btn';
        editBtn.setAttribute('aria-label', 'Edit task');
        editBtn.textContent = '\u270e'; // ✎

        const saveBtn = document.createElement('button');
        saveBtn.className   = 'task-save-btn hidden';
        saveBtn.setAttribute('aria-label', 'Save edit');
        saveBtn.textContent = '\u2714'; // ✔

        const cancelBtn = document.createElement('button');
        cancelBtn.className   = 'task-cancel-btn hidden';
        cancelBtn.setAttribute('aria-label', 'Cancel edit');
        cancelBtn.textContent = '\u2715'; // ✕

        const deleteBtn = document.createElement('button');
        deleteBtn.className   = 'task-delete-btn';
        deleteBtn.setAttribute('aria-label', 'Delete task');
        deleteBtn.textContent = '\uD83D\uDDD1'; // 🗑

        actions.appendChild(editBtn);
        actions.appendChild(saveBtn);
        actions.appendChild(cancelBtn);
        actions.appendChild(deleteBtn);

        // Inline edit error message
        const editError = document.createElement('span');
        editError.className = 'task-edit-error error-msg';
        editError.setAttribute('aria-live', 'polite');

        li.appendChild(checkbox);
        li.appendChild(titleSpan);
        li.appendChild(editInput);
        li.appendChild(actions);
        li.appendChild(editError);

        // If this task is currently in edit mode, restore the editing UI
        if (StateModule.editingTaskId === task.id) {
          titleSpan.classList.add('hidden');
          editInput.classList.remove('hidden');
          editBtn.classList.add('hidden');
          deleteBtn.classList.add('hidden');
          saveBtn.classList.remove('hidden');
          cancelBtn.classList.remove('hidden');
        }

        fragment.appendChild(li);
      });

      listEl.innerHTML = '';
      listEl.appendChild(fragment);
    },

    /**
     * Renders the quick links list by iterating StateModule.links and building
     * .quick-link-item elements. Replaces #links-container contents.
     * Shows an empty-state message when no links exist.
     *
     * Requirements: 8.1, 8.2, 8.5, 8.6
     */
    renderQuickLinks: function () {
      const container = document.getElementById('links-container');
      if (!container) return;

      if (StateModule.links.length === 0) {
        container.innerHTML = '<p class="links-empty-msg">No quick links yet. Add one above!</p>';
        return;
      }

      const fragment = document.createDocumentFragment();

      StateModule.links.forEach(function (link) {
        const wrapper = document.createElement('div');
        wrapper.className  = 'quick-link-item';
        wrapper.dataset.id = link.id;

        const anchor = document.createElement('a');
        anchor.href      = link.url;
        anchor.target    = '_blank';
        anchor.rel       = 'noopener noreferrer';
        anchor.className = 'quick-link-btn';

        const labelEl = document.createElement('label');
        labelEl.textContent = link.label;

        anchor.appendChild(labelEl);

        const deleteBtn = document.createElement('button');
        deleteBtn.className   = 'link-delete-btn';
        deleteBtn.setAttribute('aria-label', 'Delete link');
        deleteBtn.textContent = '\u2715'; // ✕

        wrapper.appendChild(anchor);
        wrapper.appendChild(deleteBtn);

        fragment.appendChild(wrapper);
      });

      container.innerHTML = '';
      container.appendChild(fragment);
    },

    /**
     * Validates that a value is a well-formed Task[] array.
     * Each element must have: id (string), title (string),
     * completed (boolean), createdAt (number).
     *
     * @param {*} value
     * @returns {boolean}
     */
    isValidTaskArray: function (value) {
      if (!Array.isArray(value)) return false;
      return value.every(function (item) {
        return (
          item !== null &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.completed === 'boolean' &&
          typeof item.createdAt === 'number'
        );
      });
    },

    /**
     * Validates that a value is a well-formed QuickLink[] array.
     * Each element must have: id (string), label (string), url (string).
     *
     * @param {*} value
     * @returns {boolean}
     */
    isValidLinkArray: function (value) {
      if (!Array.isArray(value)) return false;
      return value.every(function (item) {
        return (
          item !== null &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.label === 'string' &&
          typeof item.url === 'string'
        );
      });
    },

    /**
     * Binds all DOM event listeners for greeting, timer, tasks, and quick links.
     * Called once from init() after all render functions have run.
     *
     * Requirements: 7.4, 7.6, 6.1, 6.3, 6.4, 6.5, 9.1,
     *               1.1–1.5, 2.1–2.3, 3.1–3.5, 4.1–4.4, 5.2, C1, C3,
     *               8.1–8.6
     */
    bindEventListeners: function () {

      // ── 10.1: Greeting / name ──────────────────────────────────────────

      // Save name button click
      const nameSaveBtn = document.getElementById('name-save-btn');
      if (nameSaveBtn) {
        nameSaveBtn.addEventListener('click', function () {
          const nameInput = document.getElementById('name-input');
          GreetingModule.saveName(nameInput ? nameInput.value : '');
        });
      }

      // Enter key on name input triggers save (Req 7.6, task 13.1 also specifies this)
      const nameInput = document.getElementById('name-input');
      if (nameInput) {
        nameInput.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            GreetingModule.saveName(nameInput.value);
          }
        });
      }

      // ── 10.1: Theme toggle ─────────────────────────────────────────────

      const themeToggleBtn = document.getElementById('theme-toggle-btn');
      if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', function () {
          ThemeModule.toggle();
        });
      }

      // ── 10.1: Timer controls ───────────────────────────────────────────

      const timerStartBtn = document.getElementById('timer-start-btn');
      if (timerStartBtn) {
        timerStartBtn.addEventListener('click', function () {
          TimerModule.start();
        });
      }

      const timerStopBtn = document.getElementById('timer-stop-btn');
      if (timerStopBtn) {
        timerStopBtn.addEventListener('click', function () {
          TimerModule.pause();
        });
      }

      const timerResetBtn = document.getElementById('timer-reset-btn');
      if (timerResetBtn) {
        timerResetBtn.addEventListener('click', function () {
          TimerModule.reset();
        });
      }

      // Custom duration save (Challenge C2)
      const timerDurationSaveBtn = document.getElementById('timer-duration-save-btn');
      if (timerDurationSaveBtn) {
        timerDurationSaveBtn.addEventListener('click', function () {
          const durationInput = document.getElementById('timer-duration-input');
          const minutes = durationInput ? parseInt(durationInput.value, 10) : NaN;
          TimerModule.setDuration(minutes);
        });
      }

      // ── 10.2: Task add ─────────────────────────────────────────────────

      /**
       * Attempts to add a task from #task-input.
       * Shows #task-add-error on failure; re-renders on success.
       */
      function handleTaskAdd() {
        const taskInput    = document.getElementById('task-input');
        const taskAddError = document.getElementById('task-add-error');
        const title        = taskInput ? taskInput.value : '';

        const result = TaskModule.addTask(title);

        if (!result.ok) {
          if (taskAddError) taskAddError.textContent = result.reason;
        } else {
          if (taskAddError) taskAddError.textContent = '';
          if (taskInput)    taskInput.value = '';
          RenderModule.renderTaskList();
        }
      }

      const taskAddBtn = document.getElementById('task-add-btn');
      if (taskAddBtn) {
        taskAddBtn.addEventListener('click', handleTaskAdd);
      }

      // Enter key on task input also adds task (Req 1.1)
      const taskInput = document.getElementById('task-input');
      if (taskInput) {
        taskInput.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            handleTaskAdd();
          }
        });
      }

      // ── 10.2: Sort select ──────────────────────────────────────────────

      const sortSelect = document.getElementById('sort-select');
      if (sortSelect) {
        sortSelect.addEventListener('change', function () {
          StateModule.sortOrder = sortSelect.value;
          RenderModule.renderTaskList();
        });
      }

      // ── 10.2: Task list — delegated click handler ──────────────────────

      const taskList = document.getElementById('task-list');
      if (taskList) {
        taskList.addEventListener('click', function (e) {
          const target = e.target;
          const li     = target.closest('li[data-id]');
          if (!li) return;
          const taskId = li.dataset.id;

          // ── Checkbox toggle ──────────────────────────────────────────
          if (target.classList.contains('task-checkbox')) {
            const toggleResult = TaskModule.toggleTask(taskId);
            if (!toggleResult.ok) {
              // Revert the checkbox visual state since save failed
              target.checked = !target.checked;
              RenderModule.showBanner(toggleResult.reason || 'Could not save task change.');
              return;
            }
            // Update the li class without full re-render
            if (target.checked) {
              li.classList.add('complete');
            } else {
              li.classList.remove('complete');
            }
            // If a sort is active, re-render to maintain sorted order (Req C3.3)
            if (StateModule.sortOrder !== 'default') {
              RenderModule.renderTaskList();
            }
            return;
          }

          // ── Edit button ──────────────────────────────────────────────
          if (target.classList.contains('task-edit-btn')) {
            // Enforce single-edit-mode: cancel any existing edit first
            if (StateModule.editingTaskId !== null && StateModule.editingTaskId !== taskId) {
              RenderModule.renderTaskList();
            }

            StateModule.editingTaskId = taskId;

            const titleSpan  = li.querySelector('.task-title');
            const editInput  = li.querySelector('.task-edit-input');
            const editBtn    = li.querySelector('.task-edit-btn');
            const saveBtn    = li.querySelector('.task-save-btn');
            const cancelBtn  = li.querySelector('.task-cancel-btn');
            const deleteBtn  = li.querySelector('.task-delete-btn');

            if (titleSpan)  titleSpan.classList.add('hidden');
            if (editInput)  editInput.classList.remove('hidden');
            if (editBtn)    editBtn.classList.add('hidden');
            if (deleteBtn)  deleteBtn.classList.add('hidden');
            if (saveBtn)    saveBtn.classList.remove('hidden');
            if (cancelBtn)  cancelBtn.classList.remove('hidden');
            if (editInput)  editInput.focus();
            return;
          }

          // ── Save edit button ─────────────────────────────────────────
          if (target.classList.contains('task-save-btn')) {
            const editInput  = li.querySelector('.task-edit-input');
            const editError  = li.querySelector('.task-edit-error');
            const newTitle   = editInput ? editInput.value : '';

            const result = TaskModule.editTask(taskId, newTitle);
            if (!result.ok) {
              if (editError) editError.textContent = result.reason;
            } else {
              if (editError) editError.textContent = '';
              StateModule.editingTaskId = null;
              RenderModule.renderTaskList();
            }
            return;
          }

          // ── Cancel edit button ───────────────────────────────────────
          if (target.classList.contains('task-cancel-btn')) {
            StateModule.editingTaskId = null;
            RenderModule.renderTaskList();
            return;
          }

          // ── Delete button ────────────────────────────────────────────
          if (target.classList.contains('task-delete-btn')) {
            // Req 4.1: show confirmation prompt before deleting
            const confirmed = window.confirm('Delete this task?');
            if (confirmed) {
              // If the deleted task was in edit mode, clear that state
              if (StateModule.editingTaskId === taskId) {
                StateModule.editingTaskId = null;
              }
              const deleteResult = TaskModule.deleteTask(taskId);
              if (!deleteResult.ok) {
                RenderModule.showBanner(deleteResult.reason || 'Could not delete task.');
              }
              RenderModule.renderTaskList();
            }
            return;
          }
        });

        // ── Enter/Escape keyboard shortcuts inside edit inputs ─────────
        taskList.addEventListener('keydown', function (e) {
          const target = e.target;
          if (!target.classList.contains('task-edit-input')) return;

          const li     = target.closest('li[data-id]');
          if (!li) return;
          const taskId = li.dataset.id;

          if (e.key === 'Enter') {
            const editError = li.querySelector('.task-edit-error');
            const result    = TaskModule.editTask(taskId, target.value);
            if (!result.ok) {
              if (editError) editError.textContent = result.reason;
            } else {
              if (editError) editError.textContent = '';
              StateModule.editingTaskId = null;
              RenderModule.renderTaskList();
            }
          } else if (e.key === 'Escape') {
            StateModule.editingTaskId = null;
            RenderModule.renderTaskList();
          }
        });
      }

      // ── 10.3: Quick link add ───────────────────────────────────────────

      const linkAddBtn = document.getElementById('link-add-btn');
      if (linkAddBtn) {
        linkAddBtn.addEventListener('click', function () {
          const labelInput    = document.getElementById('link-label-input');
          const urlInput      = document.getElementById('link-url-input');
          const linkAddError  = document.getElementById('link-add-error');

          const label = labelInput ? labelInput.value : '';
          const url   = urlInput   ? urlInput.value   : '';

          const result = QuickLinksModule.addLink(label, url);

          if (!result.ok) {
            if (linkAddError) linkAddError.textContent = result.reason;
          } else {
            if (linkAddError) linkAddError.textContent = '';
            if (labelInput)   labelInput.value = '';
            if (urlInput)     urlInput.value   = '';
            RenderModule.renderQuickLinks();
          }
        });
      }

      // ── 10.3: Quick links container — delegated delete click ───────────

      const linksContainer = document.getElementById('links-container');
      if (linksContainer) {
        linksContainer.addEventListener('click', function (e) {
          if (e.target.classList.contains('link-delete-btn')) {
            const wrapper = e.target.closest('[data-id]');
            if (!wrapper) return;
            const linkId = wrapper.dataset.id;
            QuickLinksModule.deleteLink(linkId);
            RenderModule.renderQuickLinks();
          }
        });
      }

    }, // end bindEventListeners

    /**
     * App bootstrap. Called once on DOMContentLoaded.
     *
     * Order of operations:
     *  1. Apply saved theme (Req 9.4)
     *  2. Check localStorage availability (Req 11.3)
     *  3. Load & validate tasks (Req 5.1, 5.3)
     *  4. Load & validate quick links
     *  5. Load display name
     *  6. Load timer config (Challenge C2)
     *  7. Call render functions
     *  8. Bind event listeners
     */
    init: function () {

      // ── Step 1: Apply saved theme before visible content renders (Req 9.4)
      ThemeModule.loadSaved();

      // ── Step 2: Check localStorage availability (Req 11.3)
      if (!StorageModule.isAvailable()) {
        RenderModule.showBanner('Storage unavailable \u2013 data will not be saved.');
        // Skip all localStorage reads; state stays at defaults.
      } else {

        // ── Step 3: Load tasks with malformed-data validation (Req 5.1, 5.3)
        const rawTasks = StorageModule.load('tld_tasks', []);
        if (RenderModule.isValidTaskArray(rawTasks)) {
          StateModule.tasks = rawTasks;
        } else {
          StateModule.tasks = [];
          RenderModule.showBanner('Saved tasks could not be loaded. Starting fresh.');
        }

        // ── Step 4: Load quick links with malformed-data validation
        const rawLinks = StorageModule.load('tld_links', []);
        if (RenderModule.isValidLinkArray(rawLinks)) {
          StateModule.links = rawLinks;
        } else {
          StateModule.links = [];
        }

        // ── Step 5: Load display name (Req 7.4)
        const savedName = StorageModule.load('tld_displayName', '');
        if (typeof savedName === 'string') {
          StateModule.displayName = savedName;
        }

        // ── Step 6: Load timer config (Challenge C2, Req 6.1)
        const timerConfig = StorageModule.load('tld_timerConfig', null);
        if (
          timerConfig !== null &&
          typeof timerConfig === 'object' &&
          typeof timerConfig.durationMinutes === 'number' &&
          timerConfig.durationMinutes >= 1 &&
          timerConfig.durationMinutes <= 60
        ) {
          StateModule.timer.configured = timerConfig.durationMinutes * 60;
          StateModule.timer.remaining  = StateModule.timer.configured;
          // Restore the duration input value to reflect saved config (Req C2)
          const durationInput = document.getElementById('timer-duration-input');
          if (durationInput) {
            durationInput.value = timerConfig.durationMinutes;
          }
        }

      } // end else (storage available)

      // ── Start clock interval — tick once immediately, then every 1 s (Req 7.2)
      GreetingModule.tick();
      setInterval(GreetingModule.tick, 1000);

      // ── Step 7: Call render functions
      RenderModule.renderGreeting();
      RenderModule.renderTimer();
      RenderModule.renderTaskList();
      RenderModule.renderQuickLinks();

      // ── Step 8: Bind all event listeners
      RenderModule.bindEventListeners();

    },

  };

  // ─── App entry point ──────────────────────────────────────────────────────
  // DOMContentLoaded fires after the HTML is parsed and the script has been
  // evaluated (script tag uses `defer`), so all module objects above are
  // guaranteed to be in scope when init() runs.

  document.addEventListener('DOMContentLoaded', function () {
    RenderModule.init();
  });

})();
