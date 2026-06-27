"use client";

import {
  generatedPostTopics,
  type GeneratedPostTopic,
} from "@/lib/generated-post-types";
import { useMemo, useSyncExternalStore } from "react";
import {
  topicInterestLevels,
  type TopicInterestLevel,
  type TopicInterestPreferences,
} from "./types";

const topicPreferenceStorageKey = "next-dispatch-topic-preferences";
const topicPreferenceStorageEvent = "next-dispatch-topic-preferences-updated";

export function useStoredTopicPreferences(): TopicInterestPreferences {
  const snapshot = useSyncExternalStore(
    subscribeToTopicPreferenceChanges,
    readTopicPreferenceSnapshot,
    readEmptyTopicPreferenceSnapshot,
  );

  return useMemo(() => parseTopicPreferenceSnapshot(snapshot), [snapshot]);
}

export function writeStoredTopicPreferences(
  preferences: TopicInterestPreferences,
): void {
  window.localStorage.setItem(
    topicPreferenceStorageKey,
    JSON.stringify(preferences),
  );
  window.dispatchEvent(new Event(topicPreferenceStorageEvent));
}

function subscribeToTopicPreferenceChanges(
  onStoreChange: () => void,
): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleChange = () => {
    onStoreChange();
  };

  window.addEventListener("storage", handleChange);
  window.addEventListener(topicPreferenceStorageEvent, handleChange);

  return () => {
    window.removeEventListener("storage", handleChange);
    window.removeEventListener(topicPreferenceStorageEvent, handleChange);
  };
}

function readTopicPreferenceSnapshot(): string {
  if (typeof window === "undefined") {
    return "{}";
  }

  return window.localStorage.getItem(topicPreferenceStorageKey) ?? "{}";
}

function readEmptyTopicPreferenceSnapshot(): string {
  return "{}";
}

function parseTopicPreferenceSnapshot(
  snapshot: string,
): TopicInterestPreferences {
  try {
    const parsedPreferences = JSON.parse(snapshot) as unknown;

    if (parsedPreferences && typeof parsedPreferences === "object") {
      return Object.entries(parsedPreferences).reduce<TopicInterestPreferences>(
        (preferences, [topic, level]) => {
          if (isGeneratedPostTopic(topic) && isTopicInterestLevel(level)) {
            preferences[topic] = level;
          }

          return preferences;
        },
        {},
      );
    }
  } catch {
    return {};
  }

  return {};
}

function isGeneratedPostTopic(value: unknown): value is GeneratedPostTopic {
  return (
    typeof value === "string" &&
    (generatedPostTopics as readonly string[]).includes(value)
  );
}

function isTopicInterestLevel(value: unknown): value is TopicInterestLevel {
  return (
    typeof value === "string" &&
    (topicInterestLevels as readonly string[]).includes(value)
  );
}
