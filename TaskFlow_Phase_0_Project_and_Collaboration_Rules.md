# TaskFlow --- Project Overview and Phase 0 Business Rules

**Document status:** Phase 0 business-rule baseline\
**Last updated:** 27 October 2026\
**Scope:** Product overview, collaboration workflows, notification
behavior, recovery rules, and Phase 0 completeness review\
**Implementation status:** Architecture and coding have not started as
part of this workflow.

> **Decision-status note:** Rules 1--147 were explicitly selected during
> the conversation. Rules 148--150 were accepted as recommended
> defaults. Rule 151 was recommended but not explicitly confirmed. Any
> additional recommendations in the completeness review are labelled as
> recommended defaults, not as user-approved decisions.

------------------------------------------------------------------------

## 1. Project Overview

TaskFlow is a task-management and collaboration application. It supports
personal task ownership, task assignment to contacts, multi-assignee
workflows, submission and review, discussion, activity history, in-app
notifications, and notification-history management.

The product is being defined through a **Phase 0 business-rules-first
process**. The purpose is to settle expected user-visible behavior and
edge cases before moving into architecture, database design, UI
implementation, or coding.

### 1.1 Main product areas

-   Account registration, login, and logout.
-   Landing page, dashboard, sidebar, and account menu.
-   Task creation, editing, deletion, recovery, priority, due dates,
    visibility, and status.
-   Contacts, contact requests, accepting/rejecting requests, and
    removing contacts.
-   Task assignment, acceptance, reassignment, multiple assignees, and
    independent assignee progress.
-   Comments, messages, submitted work, supporting files, review
    feedback, approval, and rework.
-   Task activity/history and progress visibility.
-   In-app notification delivery, preferences, task-level muting, unread
    counts, archive, pinning, search, filters, sorting, bulk actions,
    Recently Deleted, and recovery.
-   An isolated visitor/demo dashboard that cannot access or modify real
    user data.
-   Personal features require registration/login.

### 1.2 Core product principles

1.  **Creator ownership:** The task creator owns the task's details and
    final review decisions.
2.  **Independent assignee workflows:** Each assignee has their own
    acceptance, status, submission, and review lifecycle.
3.  **Explicit review:** Assignees submit work for review; they cannot
    mark their work Completed directly.
4.  **History preservation:** Deletion, removal, restoration, reopening,
    and review cycles preserve relevant historical records.
5.  **Permission-aware collaboration:** Contact state, task assignment,
    visibility, and task status determine what a participant can view or
    change.
6.  **User-controlled notifications:** Category preferences and
    task-level muting govern notification delivery.
7.  **Predictable recovery:** Deleted tasks and deleted notifications
    have explicit recovery windows and different recovery behavior.
8.  **No premature implementation:** Business rules must be consolidated
    before architecture or coding begins.

------------------------------------------------------------------------

## 2. Phase 0 Status

The collaboration workflow reached Rule 151.

-   **Rules 1--147:** Explicit decisions recorded.
-   **Rule 148:** Recommended Option A was accepted --- bulk-delete
    archived notifications without confirmation.
-   **Rule 149:** Recommended Option A was accepted --- preserve pinned
    status when archived notifications are moved to Recently Deleted.
-   **Rule 150:** Recommended Option A was accepted --- show empty
    states when a notification view has no eligible items.
-   **Rule 151:** A search-specific empty state was recommended, but the
    user did not explicitly confirm it.
-   A final completeness review covered contacts, task ownership,
    assignments, reviews, deadlines, notifications, recovery, bulk
    operations, and cross-rule consistency.
-   **Architecture and coding have not started** as part of this Phase 0
    workflow.

------------------------------------------------------------------------

## 3. Task Ownership, Assignment, and Contact Rules

### Rules 1--18: Basic task collaboration

1.  The creator owns task details. Assignees can view tasks, update
    their own status, and comment, but cannot edit title, description,
    priority, or due date.
2.  An assignee can accept an assignment but cannot reject it through
    the assignment workflow; concerns can be discussed.
3.  The creator can unassign an assignee at any time. The affected
    assignee is notified.
4.  Removing a contact does not cancel an existing assignment; it
    disables contact-based messaging and access as defined by the
    collaboration rules.
5.  The creator and assignee can view and add comments on an assigned
    task, subject to the applicable permissions and contact state.
6.  The creator can immediately delete an assigned task. It disappears
    from active lists, limited audit/history is retained, and the
    assignee is notified.
7.  An assignee cannot mark work Completed directly. They submit it for
    review, and the creator approves it.
8.  Submitted for Review remains pending until the creator acts. There
    is no automatic completion.
9.  The creator can return a submission to In Progress with a rework
    comment; the assignee is notified.
10. The creator can replace an assignee directly. Both affected users
    are notified, and the new assignee must accept.
11. While a contact request is pending, the sender can view or cancel
    the request but cannot message or assign tasks through that contact
    relationship.
12. After a contact request is rejected, the sender can resend it
    immediately.
13. Either accepted contact can initiate a conversation.
14. Messages cannot be edited after sending.
15. There is no block feature; users can remove a contact.
16. Account deletion is blocked until assigned tasks and shared records
    are resolved.
17. Only the creator can change task details, priority, or due date.
    Assignees can suggest changes through comments or messages.
18. There is no Cancelled status; a task that is no longer needed can be
    deleted.

### Rules 19--28: Multiple assignees and permissions

19. A task can have multiple assignees. Each has an individual
    acceptance, status, and comment workflow.
20. Each assignee follows an independent status/review lifecycle. The
    task becomes Completed only after every active assignee's work is
    approved.
21. The creator can remove one assignee independently; that user is
    notified and other assignees are unaffected.
22. Removing a contact does not remove the assignment. The assignee can
    continue permitted task work, status changes, submissions, reviews,
    and comments as specified by the contact-removal rules;
    contact-based messaging is disabled.
23. If the contact is removed and a new contact request is pending,
    collaboration is paused. The assignee can view the task but cannot
    update status, submit, or comment until the contact request is
    accepted.
24. If an assignee is removed after submitting work, the submission and
    review history remain. The creator can review it; other assignees
    are unaffected.
25. A removed assignee loses access to the task and its history; the
    creator retains records.
26. If contact removal occurs while a submission awaits review, the
    creator can review already-submitted work, but new
    comments/collaboration are paused until reconnection.
27. If the creator returns a submission during contact removal, the
    creator sets it to In Progress and records a rework comment. The
    assignee is notified but cannot resume work or comment until the
    contact is accepted again.
28. The creator can edit task details at any time. All active assignees
    are notified.

### Rules 29--40: Acceptance, deadlines, and submission files

29. An assignment expires automatically if the assignee does not accept
    within the defined period.
30. On assignment expiry, both creator and assignee are notified and the
    assignment is released; the creator can assign someone else.
31. The default assignment-acceptance period is **3 days**.
32. An accepted assignment with no progress remains active. No automatic
    action occurs; the creator can check in or unassign the user.
33. An assignee can submit work for review at any time, regardless of
    the due date.
34. If the creator does not review within the defined period, remind the
    creator. The submission remains pending; there is no auto-approval.
35. An assignee can withdraw a submission before the creator reviews it;
    status returns to In Progress.
36. If a submission is withdrawn, the latest state wins. The creator
    cannot approve or return the withdrawn submission.
37. An assignee can upload files with a submission and add supporting
    comments.
38. The creator can provide file-specific feedback and an overall
    comment, then return the submission for rework.
39. After approval, the creator and submitting assignee can
    view/download approved files.
40. After an assignee is removed, the creator and remaining assignees
    retain access to that assignee's submitted files; the removed
    assignee loses task/history access.

### Rules 41--53: Visibility, progress, self-assignment, and reopening

41. The creator chooses progress visibility: **Full progress
    visibility**, **Summary only**, or **Private progress**.
42. The creator can change visibility at any time; new permissions apply
    immediately.
43. Overall completion percentage is based on approved assignees,
    subject to visibility. The task is Completed only when every active
    assignee is approved.
44. Completion percentage is based on current active assignees only.
    Removed assignees are excluded, but history is preserved.
45. If all assignees are removed, the task becomes unassigned while
    retaining its status and history.
46. Only the original creator can reassign an unassigned task.
47. The creator can self-assign and follows the same status/submission
    workflow as other assignees.
48. The creator can approve their own submission when the task is
    self-assigned.
49. Only the creator can approve or return submissions from other
    assignees.
50. The creator cannot delete their account until all created tasks are
    completed, deleted, or otherwise resolved.
51. If the creator is inactive, tasks remain active and assignees can
    continue working, but only the creator can review or delete them.
52. The creator can reopen a completed task; active assignees return to
    In Progress.
53. After reopening, every active assignee must complete a new
    work/review cycle. Previous approvals remain in history but do not
    count toward current completion.

------------------------------------------------------------------------

## 4. Deleted Task Recovery and Notification Behavior

### Rules 54--74: Recovery and editing deleted tasks

54. The creator can restore a deleted task only within the defined
    recovery period; after that, restoration is unavailable.
55. Restoring a task restores previous assignees and statuses and
    notifies affected users, subject to the notification rules below.
56. If a previous assignee is no longer an accepted contact, restore the
    historical assignment but pause collaboration until the contact is
    accepted again.
57. Restoration preserves the original due date, even if it is in the
    past. The creator can edit it afterward.
58. If the restored task is overdue, restored assignees receive a
    required notification that it was restored and is overdue.
59. After the recovery period, restoration is permanently unavailable; a
    new task must be created.
60. The deleted-task recovery period is **7 days**.
61. Only the original creator can restore a deleted task during the
    7-day window.
62. Delete Task acts immediately without confirmation, except where a
    specific warning rule applies.
63. If submissions are pending, allow deletion but show a warning.
64. If assignees are working, allow deletion but warn that they may lose
    ongoing work.
65. Comments/discussion remain in historical records and return to
    active views only if the task is restored.
66. The creator chooses whether to notify previous assignees when
    restoring. Required overdue notices still apply.
67. The creator can edit details while a task is deleted or restore it
    first and then edit.
68. The creator chooses whether to notify previous assignees about edits
    made while deleted.
69. If the creator chose not to notify users about changes while
    deleted, suppress ordinary restoration/edit notifications; required
    overdue notices still apply.
70. Restore the task before changing its assignee list.
71. The creator chooses whether scheduled notifications continue while
    the task is deleted.
72. Only the creator can change notification settings while a task is
    deleted.
73. On restoration, the creator chooses whether to resume the original
    notification schedule or start a fresh one.
74. The creator can change the due date at any time after restoration;
    the change applies immediately.

### Rules 75--81: Changes and notification recipients

75. Changing a due date updates the deadline only; statuses and
    submission states remain unchanged.
76. Notify all active assignees whenever priority changes.
77. Notify all active assignees whenever title or description changes.
78. Notify all active assignees whenever progress visibility changes.
79. When the assignment list changes, notify new, removed, and remaining
    active assignees as applicable.
80. When an assignee submits work, only the creator is notified. Other
    assignees can see progress according to visibility settings.
81. When the creator approves or returns a submission, notify only the
    affected assignee. The creator receives no additional notification,
    and other assignees are not notified.

------------------------------------------------------------------------

## 5. Notification Delivery and Preferences

### Rules 82--101: Events, deadlines, and preferences

82. When an assignee withdraws a submission before review, status
    returns to In Progress and the creator is not notified.
83. When an assignment expires because it was not accepted within three
    days, notify both creator and assignee.
84. Notify the creator whenever an assignee accepts an assignment.
85. Notify all active assignees whenever title, description, priority,
    or due date changes.
86. Notify the creator whenever an assignee comments on an active task.
87. For comments, notify the creator only; other assignees can view
    comments according to progress visibility.
88. Notify the creator whenever an assignee changes status.
89. When a due date is approaching and work is not approved, notify the
    creator and each affected assignee.
90. If work remains unapproved after the due date, notify both creator
    and affected assignee, mark the work overdue, and keep the task
    active.
91. Once overdue work is approved, clear the active overdue indicator
    but preserve the overdue event in history.
92. If the creator extends an overdue task's due date into the future,
    clear the active overdue indicator while preserving the earlier
    overdue event.
93. If the extended deadline later passes without approval, mark the
    work overdue again and notify both creator and affected assignee.
94. Send weekly overdue reminders to creator and affected assignee until
    work is approved or the deadline is extended.
95. Each user can independently mute/unmute notifications for an
    individual task; this does not affect other participants.
96. Muting a task suppresses all notifications related to that task for
    that user until unmuted.
97. When a task is unmuted, show a summary of missed notifications
    rather than replaying every notification individually.
98. Muting is task-level only; users cannot mute activity from an
    individual assignee.
99. Users can independently enable/disable app-wide notification
    categories: assignment updates, comments, status changes, reviews,
    and deadline reminders.
100. Never send notifications from a disabled category, even for
     otherwise critical events.
101. Notifications are **in-app only**; no email or push notifications.

------------------------------------------------------------------------

## 6. Notification History, Archive, Pinning, and Recently Deleted

### Rules 102--126: History management

102. Notifications older than **30 days** are archived, not deleted, and
     remain accessible in notification history.
103. Users can mark individual notifications as read and mark all
     notifications as read.
104. Users can delete individual notifications or clear all current
     notifications; this does not delete task history.
105. Clear All removes current notifications only; archived
     notifications remain in history.
106. Deleted notifications go to Recently Deleted for **30 days** and
     can be restored during that period.
107. Notifications in Recently Deleted are permanently removed after 30
     days.
108. Search current and archived notification history by keyword, task
     title, or sender.
109. Normal notification search includes current and archived
     notifications only; Recently Deleted is accessed separately.
110. Category filters are available on current and archived notification
     history alongside keyword search.
111. Read-status filters are **All**, **Unread**, and **Read** for
     current and archived history.
112. Sort current/archived history by newest first, oldest first, or
     notification category.
113. Users can pin/unpin notifications; pinned notifications still
     follow the 30-day archiving policy.
114. Pinned status is preserved when a notification is archived.
115. Users can pin/unpin notifications in both current and archived
     history.
116. There are no custom or preset labels; pinning is the only way to
     mark important notifications.
117. Users can pin any number of notifications, including multiple from
     the same task.
118. A dedicated Pinned view contains pinned notifications from current
     and archived history.
119. Deleted pinned notifications retain pinned status in Recently
     Deleted; if restored within 30 days, they return pinned.
120. Users can restore individual notifications or restore all
     notifications in Recently Deleted.
121. Restored notifications retain their previous read/unread status.
122. Users can permanently delete individual or all notifications in
     Recently Deleted before the 30-day recovery period expires.
123. Require confirmation before permanently deleting an individual
     notification or all notifications in Recently Deleted.
124. Clear All removes current notifications immediately, without Undo;
     cleared notifications cannot be recovered through Recently Deleted,
     and archived notifications remain.
125. Clear All is immediate and does not require confirmation.
126. Notification history cannot be exported; it remains accessible
     within TaskFlow.

### Rules 127--132: Unread indicators and restoration

127. Display an unread notification count badge on the notification
     bell/icon. Update it as notifications are received and read.
128. Opening the notification center automatically marks all **visible**
     unread notifications as read. Unread notifications not visible
     remain unread until displayed or explicitly marked read.
129. Opening an archived unread notification automatically marks it read
     and updates the unread count.
130. Users can mark current notifications as unread. Archived
     notifications remain read once opened and cannot be marked unread
     again.
131. Users can move archived notifications back to the current
     notification center while preserving read/unread and pinned status.
132. Restoring an archived notification starts a new 30-day archiving
     period from the restoration date.

------------------------------------------------------------------------

## 7. Bulk Notification Operations

### Rules 133--149: Archive, unarchive, delete, and selection

133. Users can manually archive current notifications at any time while
     preserving read/unread and pinned statuses.
134. Users can select multiple current notifications and archive only
     the selected ones; there is no Archive All action.
135. Bulk selection is limited to the current page; selections reset
     when navigating to another page.
136. Each notification has a checkbox for bulk selection.
137. A master checkbox selects/deselects all notifications on the
     current page only.
138. For mixed bulk-archive selections, archive current notifications
     and silently skip already-archived ones.
139. Bulk archive occurs without a result message, success confirmation,
     or summary.
140. **Option A selected:** Pinned notifications can be archived through
     bulk selection; pinned status is preserved.
141. **Option A selected:** Users can select multiple archived
     notifications on the current page and restore them to the current
     notification center in one action.
142. **Option A selected:** Bulk-unarchive occurs silently, without a
     success message, confirmation, or summary.
143. **Option A selected:** In a bulk-unarchive selection, restore
     eligible archived notifications and silently skip notifications
     already in the current notification center.
144. **Option A selected:** Bulk-unarchive selection is
     current-page-only; selection resets when navigating to another
     page. There is no cross-page selection or separate Restore All
     action for the archive view.
145. **Option A selected:** Provide a master checkbox to select/deselect
     all archived notifications on the current page.
146. **Option A selected:** Display/enable the bulk-unarchive action
     only when at least one archived notification is selected.
147. **Option A selected:** Users can bulk-delete archived notifications
     on the current page by moving selected items to Recently Deleted.
148. **Recommended default accepted:** Bulk-delete archived
     notifications without confirmation; move selected items to Recently
     Deleted and apply the existing 30-day recovery period.
149. **Recommended default accepted:** Preserve pinned status when
     archived notifications are moved to Recently Deleted. If restored
     within 30 days, they return with pinned status and previous
     read/unread state intact.

------------------------------------------------------------------------

## 8. Empty States and Search

150. **Recommended default accepted:** When a notification view has no
     eligible notifications, show a clear empty state such as "No
     notifications yet" or "No archived notifications." Keep search,
     filters, and navigation available where applicable; hide or disable
     bulk actions when no eligible items exist; provide a clear way to
     return to the main notification view when appropriate.

151. **Recommended, not explicitly confirmed:** When a notification
     search has no matches, display "No notifications match your
     search." Preserve the search query and selected filters so the user
     can edit or clear them without losing unrelated preferences.

------------------------------------------------------------------------

## 9. Cross-Rule Consistency Requirements

These are important interpretations of the existing rules, not new
architecture decisions.

1.  **Notification preferences:** A disabled notification category
    suppresses notifications from that category, even for otherwise
    important events (Rule 100).
2.  **Task mute and category preferences:** Both restrictions apply.
    Unmuting a task does not override a disabled category.
3.  **Deleted tasks:** Apply the creator's saved notification
    preferences. Ordinary task notifications can be suppressed according
    to the saved deletion preferences; explicitly required overdue
    notices remain an exception.
4.  **Completion percentage:** Calculate against active assignees only.
    Removed assignees' historical records remain available to the
    creator but do not count toward current completion.
5.  **Reopened tasks:** Historical approvals remain in the activity
    history but do not count toward the new review cycle.
6.  **Pinned notifications:** Pinning does not exempt a notification
    from archiving after 30 days.
7.  **Clear All:** Clear All is a special exception to normal
    deletion/recovery; current notifications cleared this way do not
    enter Recently Deleted.
8.  **Bulk selection:** Selection applies only to the current page and
    resets when navigating away.
9.  **Mixed selections:** Process eligible items and silently skip
    ineligible items where established by the relevant bulk-action
    rules.
10. **Restored notifications:** Preserve pinned/read state and restart
    the 30-day archiving period.
11. **Task deletion and notification deletion differ:** Deleted tasks
    have a seven-day recovery window; notifications moved to Recently
    Deleted have a 30-day recovery window.
12. **Contact removal:** Does not automatically cancel assignment, but
    may restrict collaboration until the contact relationship is
    restored.

------------------------------------------------------------------------

## 10. Completeness Review by Area

  -----------------------------------------------------------------------
  Area                                Review result
  ----------------------------------- -----------------------------------
  Contacts and contact requests       Covered

  Task ownership and editing          Covered
  permissions                         

  Assignment acceptance and expiry    Covered

  Multiple assignees and individual   Covered
  status                              

  Submission, review, rework, and     Covered
  withdrawal                          

  Task visibility and progress        Covered
  percentage                          

  Task deletion, restoration, and     Covered
  reopening                           

  Due dates and overdue reminders     Covered

  Notification event recipients       Covered

  In-app notification preferences     Covered

  Task-level muting                   Covered

  Notification history and search     Covered

  Categories, read status, and        Covered
  sorting                             

  Pinning and Pinned view             Covered

  Recently Deleted and recovery       Covered

  Bulk archive/unarchive/delete       Covered

  Empty views and no-search-results   Covered, with Rule 151 awaiting
  behavior                            explicit confirmation

  Final consolidated specification    Still required before
                                      implementation
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 11. Recommended Remaining Defaults

These recommendations help keep the rules consistent. They should be
treated as **proposals unless already established by an explicit rule**.

-   If both a task mute and a disabled category apply, suppress the
    notification.
-   When unmuting, show a missed-notification summary, but do not
    deliver notifications from disabled categories.
-   Keep overdue reminders tied to the outstanding approval and
    applicable deadline state; stop when work is approved or the
    deadline is extended as defined.
-   Preserve the creator's notification choices for deleted tasks, while
    retaining mandatory overdue-notice exceptions.
-   For empty search results, preserve the query and filters and let the
    user edit or clear them.
-   Keep bulk selection page-scoped and reset it on page navigation.
-   Keep task history and notification history separate: deleting a
    notification must not delete the associated task activity.

------------------------------------------------------------------------

## 12. Phase 0 Exit Criteria

Before moving to architecture or coding, the project should have:

-   [x] A defined task ownership model.
-   [x] Assignment, acceptance, expiry, and removal rules.
-   [x] Multi-assignee progress and review rules.
-   [x] Contact removal and collaboration pause behavior.
-   [x] Task deletion, restoration, reopening, and deadline rules.
-   [x] Notification event recipients and delivery channel.
-   [x] Notification category preferences and task-level muting.
-   [x] Notification archive, pinning, search, filters, and sorting.
-   [x] Recently Deleted and recovery behavior.
-   [x] Bulk operation selection and skip behavior.
-   [x] A completeness review of cross-rule interactions.
-   [ ] Confirm any recommended defaults that still need explicit
    approval, especially Rule 151.
-   [ ] Consolidate all business rules into a final authoritative Phase
    0 specification.
-   [ ] Only after Phase 0 sign-off, begin architecture and coding.

------------------------------------------------------------------------

## 13. Important Product Constraints to Carry Forward

-   Do not allow assignees to edit creator-owned task details.
-   Do not auto-approve submitted work.
-   Do not let historical approvals count after a task is reopened.
-   Do not let removing a contact silently erase task assignment
    history.
-   Do not let notification deletion alter task activity/history.
-   Do not let pinned status bypass notification archiving.
-   Do not use email or push notifications under the current product
    rules.
-   Do not begin architecture or coding until the business-rule
    specification is accepted as the Phase 0 baseline.

------------------------------------------------------------------------

## 14. Decision Log and Change Control

This document is a consolidated record of the Phase 0 decisions
available in the conversation summary. If any rule changes later:

1.  Record the rule number and its prior behavior.
2.  Record the new decision and reason.
3.  Identify related rules that may be affected.
4.  Update this file before implementation.
5.  Avoid silently replacing explicit decisions with recommendations.

**End of document --- TaskFlow Phase 0 Collaboration Rules and
Completeness Review**
