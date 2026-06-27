import {
  generatedPostTopics,
  type GeneratedPostTopic,
} from "@/lib/generated-post-types";
import { topicInterestLevels } from "./types";
import type {
  TopicInterestLevel,
  TopicInterestPreferences,
} from "./types";

const topicInterestLabels: Record<TopicInterestLevel, string> = {
  off: "Off",
  low: "Low",
  medium: "Medium",
  high: "High",
};

export function InterestsPanel({
  preferences,
  onChangePreference,
}: {
  preferences: TopicInterestPreferences;
  onChangePreference: (
    topic: GeneratedPostTopic,
    level: TopicInterestLevel,
  ) => void;
}) {
  const activeCount = generatedPostTopics.filter(
    (topic) => readTopicInterestLevel(preferences, topic) !== "off",
  ).length;

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8">
      <section className="border-b border-[var(--app-line-soft)] pb-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-[0]">Interests</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-[var(--app-muted)]">
              Choose how strongly each topic should shape For You, Latest, and Explore.
            </p>
          </div>
          <span className="rounded-full bg-[var(--app-blue-soft)] px-2.5 py-1 text-sm font-semibold text-[var(--app-blue)]">
            {activeCount}
          </span>
        </div>
      </section>

      <div className="divide-y divide-[var(--app-line-soft)]">
        {generatedPostTopics.map((topic) => (
          <InterestRow
            key={topic}
            topic={topic}
            level={readTopicInterestLevel(preferences, topic)}
            onChange={onChangePreference}
          />
        ))}
      </div>
    </div>
  );
}

function InterestRow({
  topic,
  level,
  onChange,
}: {
  topic: GeneratedPostTopic;
  level: TopicInterestLevel;
  onChange: (topic: GeneratedPostTopic, level: TopicInterestLevel) => void;
}) {
  const levelIndex = topicInterestLevels.indexOf(level);

  return (
    <section className="grid gap-4 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(15rem,18rem)] sm:items-center">
      <div className="min-w-0">
        <div className="flex items-center gap-3">
          <h3 className="text-base font-semibold">{topic}</h3>
          <span className="rounded-full bg-[var(--app-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--app-muted-strong)]">
            {topicInterestLabels[level]}
          </span>
        </div>
        <p className="mt-1 text-sm leading-5 text-[var(--app-muted)]">
          {readTopicInterestDescription(level)}
        </p>
      </div>

      <div className="min-w-0">
        <input
          className="w-full accent-[var(--app-blue)]"
          type="range"
          min={0}
          max={topicInterestLevels.length - 1}
          step={1}
          value={levelIndex}
          aria-label={`${topic} interest strength`}
          onChange={(event) => {
            const nextLevel =
              topicInterestLevels[Number(event.currentTarget.value)] ?? "off";

            onChange(topic, nextLevel);
          }}
        />
        <div className="relative mt-1 h-4 text-[0.7rem] font-medium text-[var(--app-muted)]">
          {topicInterestLevels.map((interestLevel, index) => {
            const isFirst = index === 0;
            const isLast = index === topicInterestLevels.length - 1;
            const position =
              (index / (topicInterestLevels.length - 1)) * 100;

            return (
              <span
                key={interestLevel}
                className={`absolute top-0 whitespace-nowrap ${
                  isFirst
                    ? "left-0 text-left"
                    : isLast
                      ? "right-0 text-right"
                      : "-translate-x-1/2 text-center"
                }`}
                style={isFirst || isLast ? undefined : { left: `${position}%` }}
              >
                {topicInterestLabels[interestLevel]}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function readTopicInterestLevel(
  preferences: TopicInterestPreferences,
  topic: GeneratedPostTopic,
): TopicInterestLevel {
  return preferences[topic] ?? "off";
}

function readTopicInterestDescription(level: TopicInterestLevel): string {
  if (level === "high") {
    return "Show this topic often when it is available.";
  }

  if (level === "medium") {
    return "Keep this topic in regular rotation.";
  }

  if (level === "low") {
    return "Include this topic occasionally.";
  }

  return "Do not use this topic as a preference signal.";
}
