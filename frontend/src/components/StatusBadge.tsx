import type { AppointmentStatus } from "../types/api";

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  const cls =
    status === "SCHEDULED"
      ? "badge badge-scheduled"
      : status === "COMPLETED"
        ? "badge badge-completed"
        : "badge badge-cancelled";
  return <span className={cls}>{status}</span>;
}

export function ArchiveStatusBadge({ isArchived }: { isArchived: boolean }) {
  return (
    <span className={`badge ${isArchived ? "badge-archived" : "badge-active"}`}>
      {isArchived ? "Archived" : "Active"}
    </span>
  );
}
