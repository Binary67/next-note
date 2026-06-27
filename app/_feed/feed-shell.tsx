import { SparkIcon } from "./icons";
import type { FeedTab, HomeFeedTab } from "./types";

const homeTabs: HomeFeedTab[] = ["For You", "Latest"];

export function FeedTabs({
  activeTab,
  onChange,
}: {
  activeTab: HomeFeedTab;
  onChange: (tab: HomeFeedTab) => void;
}) {
  return (
    <div className="app-glass sticky top-[68px] z-30 border-b border-[var(--app-line-soft)] px-4 py-3 lg:top-0 lg:px-8">
      <div className="grid h-10 grid-cols-2 rounded-full bg-[var(--app-bg)] p-1 ring-1 ring-[var(--app-line-soft)]">
        {homeTabs.map((tab) => (
          <button
            key={tab}
            className={`rounded-full text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-inset focus:ring-[rgba(0,113,227,0.12)] ${
              activeTab === tab
                ? "bg-white text-[var(--app-text)] shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
                : "text-[var(--app-muted)] hover:text-[var(--app-text)]"
            }`}
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => onChange(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
    </div>
  );
}

export function FeedViewHeader({
  title,
}: {
  title: Exclude<FeedTab, HomeFeedTab>;
}) {
  return (
    <div className="app-glass sticky top-[68px] z-30 border-b border-[var(--app-line-soft)] px-4 py-3 lg:top-0 lg:px-8">
      <div className="flex h-10 items-center">
        <h2 className="text-xl font-semibold tracking-[0] text-[var(--app-text)]">
          {title}
        </h2>
      </div>
    </div>
  );
}

export function RightRail({
  postCount,
  onSelect,
}: {
  postCount: number;
  onSelect: (message: string) => void;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[320px] shrink-0 overflow-y-auto py-7 pl-5 xl:block">
      <div className="app-glass overflow-hidden rounded-[22px] border border-white/70 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <section className="p-5">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">Feed status</h2>
              <p className="mt-1 text-sm leading-5 text-[var(--app-muted)]">
                Published posts available in the current local feed.
              </p>
            </div>
            <span className="rounded-full bg-[var(--app-blue-soft)] px-2.5 py-1 text-sm font-semibold text-[var(--app-blue)]">
              {postCount}
            </span>
          </div>
        </section>

        <section className="border-t border-[var(--app-line-soft)] p-5">
          <h2 className="text-base font-semibold">Reading mode</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--app-muted)]">
            For You follows your interests. Latest stays chronological. Explore widens the topic range.
          </p>
        </section>

        <section className="border-t border-[var(--app-line-soft)] p-5">
          <h2 className="text-base font-semibold">Sources</h2>
          <p className="mt-2 text-sm leading-6 text-[var(--app-muted)]">
            Each post keeps references to the original article and discussion.
          </p>
          <button
            className="mt-4 flex h-10 w-full items-center justify-center rounded-full border border-[var(--app-line)] bg-white/55 text-sm font-semibold transition hover:border-[var(--app-blue)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)]"
            type="button"
            onClick={() => onSelect("Source references appear on each post.")}
          >
            Learn more
          </button>
        </section>
      </div>
    </aside>
  );
}

export function EmptyFeed({
  activeTab,
  isLoading,
}: {
  activeTab: FeedTab;
  isLoading: boolean;
}) {
  const title = isLoading
    ? "Loading posts"
    : activeTab === "Saved"
      ? "No saved posts"
      : activeTab === "Explore"
        ? "No nearby posts"
      : "No posts yet";

  return (
    <div className="px-6 py-20 text-center">
      <div className="mx-auto mb-5 flex size-14 items-center justify-center rounded-full bg-[var(--app-blue-soft)] text-[var(--app-blue)] ring-1 ring-[rgba(0,113,227,0.12)]">
        <SparkIcon className="size-6" />
      </div>
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[var(--app-muted)]">
        {activeTab === "Saved"
          ? "Bookmarked posts will stay in this local view."
          : activeTab === "Explore"
            ? "Nearby discovery posts will appear after new posts are generated."
          : "New Next Dispatch posts will appear here when they are published."}
      </p>
    </div>
  );
}

export function ActionSheet({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] z-50 flex justify-center px-4 sm:bottom-8">
      <div
        className="app-glass pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-[20px] border border-white/70 px-4 py-3 shadow-[0_18px_48px_rgba(0,0,0,0.16)]"
        role="status"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--app-blue-soft)] text-[var(--app-blue)]">
          <SparkIcon className="size-4" />
        </span>
        <p className="min-w-0 flex-1 text-sm font-medium leading-5">
          {message}
        </p>
        <button
          className="flex h-8 shrink-0 items-center justify-center rounded-full px-3 text-sm font-semibold text-[var(--app-blue)] transition hover:bg-[var(--app-blue-soft)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
          type="button"
          onClick={onClose}
        >
          Done
        </button>
      </div>
    </div>
  );
}
