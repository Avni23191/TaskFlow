// ==============================================================================
// TaskFlow Domain Enums
// Based strictly on Phase 0 Business Rules and Phase 1 Architecture
// ==============================================================================

export enum TaskPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

export enum TaskVisibility {
  FULL_PROGRESS = 'FULL_PROGRESS', // All active assignees can see everyone's progress & comments
  SUMMARY_ONLY = 'SUMMARY_ONLY',   // Assignees see overall percentage only
  PRIVATE = 'PRIVATE',             // Progress visible only to task creator
}

export enum AssignmentStatus {
  PENDING_ACCEPTANCE = 'PENDING_ACCEPTANCE', // Waiting for assignee to accept (expires in 3 days)
  ACCEPTED = 'ACCEPTED',                     // Accepted by assignee, not yet in progress
  IN_PROGRESS = 'IN_PROGRESS',               // Work actively being performed
  SUBMITTED = 'SUBMITTED',                   // Work submitted for creator review
  CHANGES_REQUESTED = 'CHANGES_REQUESTED',   // Creator returned submission with rework feedback
  APPROVED = 'APPROVED',                     // Creator signed off on deliverables
  EXPIRED = 'EXPIRED',                       // 3 days elapsed without acceptance
  DECLINED = 'DECLINED',                     // Assignee declined (if permitted)
  REMOVED = 'REMOVED',                       // Creator removed assignee
}

export enum ReviewDecision {
  APPROVED = 'APPROVED',
  RETURNED = 'RETURNED', // Returned with rework comments
}

export enum ContactRequestStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

export enum NotificationCategory {
  ASSIGNMENT = 'ASSIGNMENT',
  COMMENT = 'COMMENT',
  STATUS_CHANGE = 'STATUS_CHANGE',
  REVIEW = 'REVIEW',
  DEADLINE = 'DEADLINE',
}

export enum FileScanStatus {
  PENDING = 'PENDING',
  CLEAN = 'CLEAN',
  MALICIOUS = 'MALICIOUS',
  INDETERMINATE = 'INDETERMINATE',
  FAILED = 'FAILED',
}

export enum BackgroundJobStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

