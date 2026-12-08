export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-5 py-4" aria-busy="true">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="card-panel h-24 animate-pulse bg-slate-100" />
        ))}
      </div>
      <div className="card-panel h-80 animate-pulse bg-slate-100" />
    </div>
  );
}
