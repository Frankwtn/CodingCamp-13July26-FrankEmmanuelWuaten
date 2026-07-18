# Requirements Document

## Introduction

The To-Do List Life Dashboard is a client-side web application built with HTML, CSS, and Vanilla JavaScript. It provides a clean, minimal interface for managing daily tasks, maintaining focus with a countdown timer, offering personalized greetings with a live clock, managing quick-access links, and supporting light/dark mode preferences — all without a backend server. All data is persisted in the browser's Local Storage.

### Code Structure Constraints

- THE Dashboard SHALL use a single CSS file located inside a `css/` directory.
- THE Dashboard SHALL use a single JavaScript file located inside a `js/` directory.
- THE Dashboard SHALL be written in clean, readable code with consistent indentation and meaningful variable/function names.

## Glossary

- **Dashboard**: The main application UI visible to the user, composed of the Task Panel, Timer Panel, Greeting Panel, and Quick Links Panel.
- **Task**: A single to-do item with a title, completion status, and optional category label.
- **Task_List**: The ordered collection of all Tasks currently stored in Local Storage.
- **Focus_Timer**: A simple countdown timer with a fixed or configurable work session duration.
- **Session**: One completed Focus_Timer work interval.
- **Greeting**: A time-sensitive welcome message displayed to the user based on the current hour of the day.
- **Clock**: A live display of the current local time and date shown in the Greeting Panel.
- **Theme**: The visual color scheme of the Dashboard — either "light" or "dark".
- **Quick_Link**: A named shortcut record consisting of a label and a URL, stored in Local_Storage and displayed as a clickable button.
- **Quick_Links_Panel**: The section of the Dashboard that displays and manages Quick_Links.
- **Local_Storage**: The browser's built-in key-value storage API used to persist all application data client-side.
- **User**: The person interacting with the Dashboard in a modern web browser.

---

## Requirements

### Requirement 1: Task Creation

**User Story:** As a User, I want to add new tasks to my to-do list, so that I can track what I need to accomplish.

#### Acceptance Criteria

1. WHEN the User submits a non-empty task title (1–200 characters), THE Dashboard SHALL add a new Task to the Task_List with a default completion status of "incomplete", a unique identifier, and a creation timestamp, and SHALL display it at the top of the Task_List.
2. IF the User submits an empty task title OR a title exceeding 200 characters, THEN THE Dashboard SHALL display an inline validation message specifying the violation and SHALL NOT add a Task.
3. WHEN a new Task is added, THE Dashboard SHALL persist the updated Task_List to Local_Storage before updating the visible list.
4. WHEN a new Task is added, THE Dashboard SHALL display the new Task at the top of the Task_List within 100ms.
5. IF Local_Storage is unavailable when a Task is being added, THEN THE Dashboard SHALL display an error message indicating data cannot be saved and SHALL NOT add the Task to the Task_List.

> **Challenge Criterion (Duplicate Prevention):** IF the User submits a task title that matches an existing Task title in the Task_List (case-insensitive), THEN THE Dashboard SHALL display an inline validation message indicating the duplicate and SHALL NOT add the Task.

---

### Requirement 2: Task Completion

**User Story:** As a User, I want to mark tasks as complete or incomplete, so that I can track my progress.

#### Acceptance Criteria

1. WHEN the User toggles a Task's completion checkbox, THE Dashboard SHALL update the Task's completion status in the Task_List to the opposite of its current state.
2. WHEN a Task is marked complete, THE Dashboard SHALL apply a strikethrough style to the Task title in the list.
3. WHEN a Task is marked incomplete, THE Dashboard SHALL remove the strikethrough style from the Task title in the list.
4. WHEN the completion status of a Task changes, THE Dashboard SHALL persist the updated Task_List to Local_Storage within 1 second.
5. IF Local_Storage is unavailable when persisting a completion status change, THEN THE Dashboard SHALL display an error message indicating the change cannot be saved.

---

### Requirement 3: Task Editing

**User Story:** As a User, I want to edit the title of an existing task, so that I can correct mistakes or update task descriptions without deleting and re-adding tasks.

#### Acceptance Criteria

1. WHEN the User activates the edit control on a Task, THE Dashboard SHALL enter an inline editing mode for that Task, replacing the Task title display with an editable input field pre-filled with the current Task title.
2. WHEN the User submits the edited title and the new title is between 1 and 200 characters, THE Dashboard SHALL update the Task's title in the Task_List and persist the updated Task_List to Local_Storage.
3. IF the User submits an edited title that is empty OR exceeds 200 characters, THEN THE Dashboard SHALL display an inline validation message and SHALL NOT save the change.
4. WHEN the User cancels the edit (e.g., pressing Escape or activating a cancel control), THE Dashboard SHALL exit inline editing mode and restore the original Task title without saving any changes.
5. WHILE a Task is in inline editing mode, THE Dashboard SHALL prevent the User from activating the edit control on any other Task simultaneously.

> **Challenge Criterion (Duplicate Prevention on Edit):** IF the User submits an edited title that matches an existing Task title in the Task_List (case-insensitive, excluding the Task being edited), THEN THE Dashboard SHALL display an inline validation message and SHALL NOT save the change.

---

### Requirement 4: Task Deletion

**User Story:** As a User, I want to delete tasks I no longer need, so that my list stays relevant.

#### Acceptance Criteria

1. WHEN the User activates the delete control on a Task, THE Dashboard SHALL display a confirmation prompt before deleting the Task.
2. IF the User confirms the deletion, THEN THE Dashboard SHALL remove that Task from the Task_List and persist the updated Task_List to Local_Storage.
3. IF the User cancels the deletion, THEN THE Dashboard SHALL leave the Task_List unchanged.
4. WHEN a Task is confirmed for deletion, THE Dashboard SHALL remove the Task from the visible list within 300ms.
5. IF Local_Storage is unavailable when a Task deletion is confirmed, THEN THE Dashboard SHALL display an error message indicating the deletion cannot be saved.

---

### Requirement 5: Task Persistence Across Sessions

**User Story:** As a User, I want my tasks to be saved between browser sessions, so that I do not lose my list when I close and reopen the browser.

#### Acceptance Criteria

1. WHEN the Dashboard loads, THE Dashboard SHALL read the Task_List from Local_Storage and render all previously saved Tasks within 500ms.
2. IF Local_Storage contains no Task data, THEN THE Dashboard SHALL render an empty Task_List with a placeholder message (e.g., "No tasks yet. Add one above!").
3. IF Local_Storage contains malformed JSON or invalid Task data, THEN THE Dashboard SHALL discard the invalid data, render an empty Task_List, and display a user-facing error message.
4. WHEN any Task is added, edited, or deleted, THE Dashboard SHALL update the Local_Storage entry within 200ms.
5. THE Dashboard SHALL store the Task_List under a fixed, application-specific Local_Storage key to prevent key collisions.
6. FOR ALL valid Task_List states, serializing then deserializing the Task_List SHALL produce an equivalent Task_List (round-trip property).

---

### Requirement 6: Focus Timer

**User Story:** As a User, I want a focus timer, so that I can work in structured intervals to improve concentration.

#### Acceptance Criteria

1. WHEN the User activates the Start control, THE Focus_Timer SHALL begin counting down from 25 minutes (1500 seconds).
2. WHILE the Focus_Timer is running, THE Dashboard SHALL display the remaining time in MM:SS format, updated every second.
3. WHEN the User activates the Stop control while the Focus_Timer is running, THE Focus_Timer SHALL pause the countdown and retain the remaining time accurate to the nearest second.
4. WHEN the User activates the Start control while the Focus_Timer is paused, THE Focus_Timer SHALL resume the countdown from the retained remaining time.
5. WHEN the User activates the Reset control, THE Focus_Timer SHALL stop the countdown and restore the display to 25:00 (or the current configured duration if the Challenge criterion below applies).
6. IF the Focus_Timer is already running and the User activates the Start control again, THEN THE Dashboard SHALL ignore the action and the countdown SHALL NOT reset.
7. WHEN the Focus_Timer countdown reaches 00:00, THE Dashboard SHALL display a visual notification that the Session is complete.

> **Challenge Criterion (Custom Duration):** WHEN the User sets a custom work session duration between 1 and 60 minutes and saves the setting, THE Focus_Timer SHALL use the new duration as the countdown start value for all subsequent timer starts and resets.

---

### Requirement 7: Greeting Panel with Live Clock

**User Story:** As a User, I want a personalized greeting alongside the current time and date on the Dashboard, so that the experience feels welcoming and I always know the time at a glance.

#### Acceptance Criteria

1. WHEN the Dashboard loads, THE Greeting SHALL display a message based on the current local hour: "Good Morning" for hours 5–11 (inclusive), "Good Afternoon" for hours 12–17 (inclusive), "Good Evening" for hours 18–21 (inclusive), and "Good Night" for hours 22–4 (inclusive).
2. WHILE the Dashboard is open, THE Clock SHALL display the current local time in HH:MM:SS format, updated every second.
3. WHILE the Dashboard is open, THE Clock SHALL display the current local date in a human-readable format (e.g., "Monday, July 14, 2025"), updated at least once per minute.
4. WHERE the User has saved a display name in Local_Storage, THE Greeting SHALL append the display name to the time-based message (e.g., "Good Morning, Alex!").
5. WHEN the User enters and saves a display name of 1–50 characters, THE Dashboard SHALL persist the display name to Local_Storage.
6. WHEN the User saves a display name, THE Dashboard SHALL update the Greeting within 300ms without a page reload.
7. IF the User submits an empty display name or one exceeding 50 characters, THEN THE Dashboard SHALL display an inline validation message and SHALL preserve the previously saved display name.

---

### Requirement 8: Quick Links

**User Story:** As a User, I want to save and access my favorite website links from the Dashboard, so that I can navigate to them quickly without leaving the page or typing URLs.

#### Acceptance Criteria

1. WHEN the User provides a label (1–50 characters) and a valid URL, and submits the add-link form, THE Dashboard SHALL add a new Quick_Link to the Quick_Links_Panel and persist the updated Quick_Links list to Local_Storage.
2. WHEN the User activates a Quick_Link button, THE Dashboard SHALL open the associated URL in a new browser tab.
3. IF the User submits an empty label OR a label exceeding 50 characters, THEN THE Dashboard SHALL display an inline validation message and SHALL NOT add the Quick_Link.
4. IF the User submits an invalid URL (not matching a valid URL format), THEN THE Dashboard SHALL display an inline validation message and SHALL NOT add the Quick_Link.
5. WHEN the User activates the delete control on a Quick_Link, THE Dashboard SHALL remove that Quick_Link from the Quick_Links_Panel and persist the updated Quick_Links list to Local_Storage.
6. WHEN the Dashboard loads, THE Dashboard SHALL read the Quick_Links list from Local_Storage and render all previously saved Quick_Links.
7. IF Local_Storage is unavailable when saving a Quick_Link, THEN THE Dashboard SHALL display an error message indicating data cannot be saved and SHALL NOT add the Quick_Link.

---

### Requirement 9: Light/Dark Mode Toggle

**User Story:** As a User, I want to switch between light and dark themes, so that I can use the Dashboard comfortably in different lighting conditions.

#### Acceptance Criteria

1. WHEN the User activates the theme toggle control, THE Dashboard SHALL switch the Theme between "light" and "dark", and the toggle control SHALL reflect the newly active theme.
2. WHEN the Theme changes, THE Dashboard SHALL replace the previous theme CSS class on the root HTML element with the new theme CSS class.
3. WHEN the Theme changes, THE Dashboard SHALL overwrite the theme value stored under a designated Local_Storage key with the new theme value.
4. WHEN the Dashboard loads, THE Dashboard SHALL read the saved Theme from Local_Storage and apply the corresponding CSS class to the root HTML element before any visible content is rendered.
5. IF Local_Storage contains no saved Theme, THEN THE Dashboard SHALL default to the "light" Theme before any visible content is rendered.
6. IF Local_Storage contains an invalid Theme value (not "light" or "dark"), THEN THE Dashboard SHALL discard the invalid value and default to the "light" Theme.

---

### Requirement 10: Responsive Layout

**User Story:** As a User, I want the Dashboard to be usable on different screen sizes, so that I can access it on desktop and mobile browsers.

#### Acceptance Criteria

1. THE Dashboard SHALL render without horizontal scrolling, clipped content, or unreachable controls at viewport widths from 320px to 1920px.
2. WHEN the viewport width is less than 768px, THE Dashboard SHALL stack all panels vertically in a single column, and all interactive elements SHALL have a minimum touch target size of 44×44px.
3. WHEN the viewport width is 768px or greater, THE Dashboard SHALL arrange panels in a multi-column layout of 2 to 4 columns.
4. WHEN the viewport width changes, THE Dashboard SHALL update the layout within 300ms without a page reload.

---

### Requirement 11: Browser Compatibility

**User Story:** As a User, I want the Dashboard to work reliably across modern browsers, so that I am not restricted to a single browser.

#### Acceptance Criteria

1. THE Dashboard SHALL produce identical observable behavior for Requirements 1–10 in the latest stable releases of Chrome, Firefox, Edge, and Safari.
2. THE Dashboard SHALL use only standard HTML5, CSS3, and ES6+ JavaScript features, excluding browser-specific prefixes and polyfills.
3. IF a browser does not support Local_Storage, THEN THE Dashboard SHALL display a warning message indicating data persistence is unavailable and SHALL continue operating in a read-only, non-persistent mode.
4. IF a browser does not support a required CSS or JavaScript feature, THEN THE Dashboard SHALL degrade gracefully so that core navigation and data display remain functional without data loss.

---

## Challenge Requirements (Stretch Goals)

These requirements are optional enhancements beyond the MVP. They are clearly marked as challenge features and are not required for the baseline implementation.

---

### Challenge Requirement C1: Prevent Duplicate Tasks

> Already referenced as challenge criteria in Requirements 1 and 3.

The system prevents users from adding or editing a task to have the same title as an existing task (case-insensitive). See Requirement 1 Challenge Criterion and Requirement 3 Challenge Criterion.

---

### Challenge Requirement C2: Customizable Focus Timer Duration

> Already referenced as a challenge criterion in Requirement 6.

The User can set a custom work session duration (1–60 minutes) for the Focus_Timer. See Requirement 6 Challenge Criterion.

---

### Challenge Requirement C3: Sort Tasks

**User Story:** As a User, I want to sort my task list by different criteria, so that I can organize my view without permanently reordering my tasks.

#### Acceptance Criteria

1. WHEN the User selects a sort option (e.g., "By Name A–Z", "By Name Z–A", "Incomplete First", "Complete First"), THE Dashboard SHALL reorder the displayed Task_List according to the selected sort criteria without modifying the underlying Task_List order in Local_Storage.
2. WHEN the User clears or resets the sort option, THE Dashboard SHALL restore the default display order (most recently added first).
3. WHILE a sort option is active, THE Dashboard SHALL maintain the sorted display order when Tasks are added, edited, or deleted.
