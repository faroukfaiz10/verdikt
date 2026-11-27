type SettingsRowProps = {
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
};

export function SettingsRow({
  title,
  description,
  children,
}: SettingsRowProps) {
  return (
    <div className="flex min-h-12 items-center gap-4 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-item-title">{title}</div>
        {description !== undefined && (
          <div className="mt-0.5 truncate text-item-detail-muted">
            {description}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
