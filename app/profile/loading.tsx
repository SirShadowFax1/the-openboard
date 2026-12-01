export default function LoadingProfile() {
  return (
    <main className="flex flex-1 flex-col" aria-busy="true">
      <span className="sr-only" role="status">
        Loading
      </span>
      <div className="mx-auto w-full max-w-5xl flex-1 px-5 pb-24 pt-14 lg:pt-20">
        <div className="flex items-center gap-6">
          <div className="h-24 w-24 shrink-0 animate-pulse rounded-[28px] bg-raised" />
          <div className="min-w-0 flex-1">
            <div className="h-3 w-24 animate-pulse rounded bg-raised" />
            <div className="mt-4 h-12 w-64 max-w-full animate-pulse rounded-lg bg-raised" />
          </div>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-3">
          <div className="h-28 animate-pulse rounded-[22px] border border-line bg-panel" />
          <div className="h-28 animate-pulse rounded-[22px] border border-line bg-panel" />
          <div className="h-28 animate-pulse rounded-[22px] border border-line bg-panel" />
        </div>
        <div className="mt-6 h-72 animate-pulse rounded-[22px] border border-line bg-panel" />
      </div>
    </main>
  );
}
