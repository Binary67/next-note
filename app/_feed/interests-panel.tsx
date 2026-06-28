import type {
  LearnedPreferenceProfile,
  LearnedPreferenceSignal,
  LearnedPreferenceTag,
  LearnedPreferenceTopic,
} from "@/lib/user-preference-types";
import type { ReactNode } from "react";

export function InterestsPanel({
  profile,
  onResetProfile,
}: {
  profile: LearnedPreferenceProfile;
  onResetProfile: () => void;
}) {
  const hasSignals = profile.totalSignals > 0;

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <section className="border-b border-[var(--app-line-soft)] pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-[0]">
              Learned interests
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-[var(--app-muted)]">
              Topics and tags inferred from saved posts, likes, reposts, and comments.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <span className="rounded-full bg-[var(--app-blue-soft)] px-2.5 py-1 text-sm font-semibold text-[var(--app-blue)]">
              {profile.totalSignals}
            </span>
            <button
              className="inline-flex h-9 items-center justify-center rounded-full border border-[var(--app-line)] bg-white px-4 text-sm font-semibold text-[var(--app-text)] transition hover:border-[var(--app-blue)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] disabled:cursor-not-allowed disabled:opacity-50"
              type="button"
              disabled={!hasSignals}
              onClick={onResetProfile}
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      {hasSignals ? (
        <>
          <section className="grid gap-8 border-b border-[var(--app-line-soft)] py-6 lg:grid-cols-2">
            <PreferenceList
              title="Preferred topics"
              items={profile.topics}
              emptyLabel="No topic signals yet."
              renderItem={(item) => (
                <WeightedRow
                  key={item.topic}
                  label={item.topic}
                  score={item.score}
                  signalCount={item.signalCount}
                />
              )}
            />
            <PreferenceList
              title="Preferred tags"
              items={profile.tags}
              emptyLabel="No tag signals yet."
              renderItem={(item) => (
                <WeightedRow
                  key={item.tag}
                  label={item.tag}
                  score={item.score}
                  signalCount={item.signalCount}
                />
              )}
            />
          </section>

          <section className="py-6">
            <div className="mb-1 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-[var(--app-muted-strong)]">
                Recent signals
              </h3>
              <span className="text-sm text-[var(--app-muted)]">
                {profile.engagedPostCount} posts
              </span>
            </div>
            <div className="divide-y divide-[var(--app-line-soft)]">
              {profile.recentSignals.map((signal) => (
                <RecentSignalRow key={signal.postId} signal={signal} />
              ))}
            </div>
          </section>
        </>
      ) : (
        <section className="py-10">
          <h3 className="text-base font-semibold text-[var(--app-text)]">
            No learned interests yet
          </h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-[var(--app-muted)]">
            The profile will appear after posts receive likes, saves, reposts, or comments.
          </p>
        </section>
      )}
    </div>
  );
}

function PreferenceList<TItem extends LearnedPreferenceTopic | LearnedPreferenceTag>({
  title,
  items,
  emptyLabel,
  renderItem,
}: {
  title: string;
  items: TItem[];
  emptyLabel: string;
  renderItem: (item: TItem) => ReactNode;
}) {
  return (
    <div className="min-w-0">
      <h3 className="text-sm font-semibold uppercase tracking-[0.08em] text-[var(--app-muted-strong)]">
        {title}
      </h3>
      <div className="mt-4 space-y-4">
        {items.length > 0 ? (
          items.map(renderItem)
        ) : (
          <p className="text-sm leading-6 text-[var(--app-muted)]">{emptyLabel}</p>
        )}
      </div>
    </div>
  );
}

function WeightedRow({
  label,
  score,
  signalCount,
}: {
  label: string;
  score: number;
  signalCount: number;
}) {
  const width = `${Math.max(score * 100, 4)}%`;

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-sm font-semibold text-[var(--app-text)]">
          {label}
        </span>
        <span className="shrink-0 text-xs font-medium text-[var(--app-muted)]">
          {formatScore(score)}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--app-bg)]">
        <div
          className="h-full rounded-full bg-[var(--app-blue)]"
          style={{ width }}
        />
      </div>
      <p className="mt-1 text-xs leading-5 text-[var(--app-muted)]">
        {signalCount === 1 ? "1 supporting post" : `${signalCount} supporting posts`}
      </p>
    </div>
  );
}

function RecentSignalRow({ signal }: { signal: LearnedPreferenceSignal }) {
  return (
    <article className="py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h4 className="truncate text-sm font-semibold text-[var(--app-text)]">
            {signal.title}
          </h4>
          <div className="mt-2 flex flex-wrap gap-2">
            {signal.labels.map((label) => (
              <span
                key={label}
                className="rounded-full bg-[var(--app-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--app-muted-strong)]"
              >
                {label}
              </span>
            ))}
          </div>
        </div>
        <time
          className="shrink-0 text-xs font-medium text-[var(--app-muted)]"
          dateTime={signal.lastEngagedAt}
        >
          {formatSignalTime(signal.lastEngagedAt)}
        </time>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {signal.topics.map((topic) => (
          <span
            key={topic}
            className="rounded-full bg-[var(--app-blue-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--app-blue)]"
          >
            {topic}
          </span>
        ))}
        {signal.tags.slice(0, 3).map((tag) => (
          <span
            key={tag}
            className="max-w-[12rem] truncate rounded-full bg-white px-2.5 py-1 text-xs font-medium text-[var(--app-muted)] ring-1 ring-[var(--app-line-soft)]"
          >
            {tag}
          </span>
        ))}
      </div>
    </article>
  );
}

function formatScore(score: number): string {
  return `${Math.round(score * 100)}%`;
}

function formatSignalTime(value: string): string {
  const createdAt = new Date(value).getTime();
  const diff = Date.now() - createdAt;
  const minutes = Math.max(0, Math.floor(diff / 60000));

  if (minutes < 1) {
    return "now";
  }

  if (minutes < 60) {
    return `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours}h`;
  }

  return `${Math.floor(hours / 24)}d`;
}
