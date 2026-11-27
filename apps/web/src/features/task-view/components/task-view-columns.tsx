export function TaskViewColumns({
  main,
  aside,
}: {
  main: React.ReactNode;
  aside: React.ReactNode;
}) {
  return (
    <div className="@container mt-7">
      <div className="grid grid-cols-1 gap-8 @min-[480px]:grid-cols-[minmax(0,1fr)_272px]">
        <div className="min-w-0">{main}</div>
        <div className="min-w-0">{aside}</div>
      </div>
    </div>
  );
}
