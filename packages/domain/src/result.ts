// Códigos de erro do domínio; a API os devolve como 409 (PD-22).
export const ERROR_CODES = [
  "forbidden_transition",
  "no_slot",
  "duplicate",
  "emergency",
  "regulated_queue",
  "session_closed",
  "none_eligible",
  "room_busy",
  "room_has_call",
  "room_paused",
  "pause_has_waiting",
  "pause_back_before_start",
  "pause_during_outage",
  "room_already_paused",
  "closes_session",
  "closes_queue",
  "entry_closed",
  "session_break",
  "no_show_up",
  "invalid_qr",
  "referral_pending",
  "no_permission",
  "past_deadline",
  "pending_check",
  "invalid_destination",
  "outside_place_required",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export type EventKind =
  | "entry_created"
  | "allocated"
  | "confirmed"
  | "refused"
  | "slot_released"
  | "signed_up"
  | "referral_accepted"
  | "in_reserve"
  | "registered"
  | "removed"
  | "ticket_issued"
  | "present"
  | "pending_check"
  | "pending_check_resolved"
  | "not_verified"
  | "priority_removed"
  | "priority_given"
  | "risk_confirmed"
  | "referred_to_emergency"
  | "referred_outside"
  | "risk_suggested"
  | "left"
  | "called"
  | "recalled"
  | "showed_up"
  | "attended"
  | "skipped"
  | "left_queue"
  | "no_show"
  | "no_show_voided"
  | "reassigned"
  | "come_now"
  | "turn_lost"
  | "last_call_missed"
  | "scheduler_alert"
  | "call_list"
  | "archived"
  | "still_needs"
  | "reactivated"
  | "cancelled"
  | "room_paused"
  | "turn_after_pause"
  | "room_resumed"
  | "room_closed"
  | "room_reopened";

export type Event = {
  kind: EventKind;
  entryId?: string;
  itemId?: string;
  roomId?: string;
  sessionId?: string;
  reason?: string;
  data?: Record<string, unknown>;
};

export type Result<E> = { ok: true; state: E; events: Event[] } | { ok: false; error: ErrorCode };

export function ok<E>(state: E, events: Event[] = []): Result<E> {
  return { ok: true, state, events };
}

export function failure(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}
