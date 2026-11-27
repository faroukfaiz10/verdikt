import { NOT_OFFERED } from "~/features/new-task/lib/choices";

export function ModelNotOffered() {
  return (
    <p role="alert" className="mt-3 text-center text-note-muted">
      {NOT_OFFERED.text} {NOT_OFFERED.detail}
    </p>
  );
}
