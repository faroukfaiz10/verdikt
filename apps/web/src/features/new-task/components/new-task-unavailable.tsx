type NewTaskUnavailableProps = {
  reason: string;
};

export function NewTaskUnavailable({ reason }: NewTaskUnavailableProps) {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <p role="status" className="text-body-muted">
        {reason}
      </p>
    </main>
  );
}
