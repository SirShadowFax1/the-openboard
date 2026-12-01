/** Game room skeleton: a board-sized square with a player strip above and below, and the rail beside it. */
export default function LoadingGame() {
  return (
    <main className="flex flex-1 flex-col" aria-busy="true">
      <span className="sr-only" role="status">
        Loading game
      </span>
      <div className="flex-1 px-4 py-4 lg:px-8 lg:py-8">
        <div className="game-shell">
          <div data-area="top" className="lg:rounded-t-2xl lg:border-x lg:border-t lg:border-line lg:bg-panel">
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="h-9 w-9 animate-pulse rounded-lg bg-raised" />
              <div className="h-4 w-28 animate-pulse rounded bg-raised" />
              <div className="ml-auto h-9 w-20 animate-pulse rounded-lg bg-raised" />
            </div>
          </div>
          <div data-area="board" className="aspect-square w-full animate-pulse rounded-2xl bg-panel" />
          <div data-area="bottom" className="lg:rounded-b-2xl lg:border-x lg:border-b lg:border-line lg:bg-panel">
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="h-9 w-9 animate-pulse rounded-lg bg-raised" />
              <div className="h-4 w-24 animate-pulse rounded bg-raised" />
              <div className="ml-auto h-9 w-20 animate-pulse rounded-lg bg-raised" />
            </div>
          </div>
          <div
            data-area="side"
            className="min-h-[14rem] animate-pulse rounded-2xl border border-line bg-panel lg:min-h-0 lg:rounded-none"
          />
        </div>
      </div>
    </main>
  );
}
