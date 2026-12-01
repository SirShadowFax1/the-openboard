export default function LoadingFriends() {
  return (
    <main className="flex flex-1 flex-col" aria-busy="true">
      <span className="sr-only" role="status">
        Loading
      </span>
      <div className="relative mx-auto w-full max-w-[84rem] flex-1 px-5 pb-20 pt-12 lg:px-8 lg:pt-16">
        <div className="max-w-2xl">
          <div className="h-3 w-16 animate-pulse rounded bg-raised" />
          <div className="mt-5 h-12 w-96 max-w-full animate-pulse rounded-lg bg-raised sm:h-16" />
          <div className="mt-5 h-4 w-[28rem] max-w-full animate-pulse rounded bg-panel" />
        </div>
        <div className="mt-10 grid gap-5 lg:mt-12 lg:grid-cols-2 lg:gap-6">
          <div className="h-80 animate-pulse rounded-[22px] border border-line bg-panel" />
          <div className="h-80 animate-pulse rounded-[22px] border border-line bg-panel" />
        </div>
      </div>
    </main>
  );
}
