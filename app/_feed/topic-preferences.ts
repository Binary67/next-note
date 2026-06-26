"use client";

import {
  generatedPostTopics,
  type GeneratedPostTopic,
} from "@/lib/generated-post-types";
import { useMemo, useSyncExternalStore } from "react";

const topicPreferenceStorageKey = "next-dispatch-topic-preferences";
const topicPreferenceStorageEvent = "next-dispatch-topic-preferences-updated";

export function useStoredTopicPreferences(): GeneratedPostTopic[] {
  const snapshot = useSyncExternalStore(
    subscribeToTopicPreferenceChanges,
    readTopicPreferenceSnapshot,
    readEmptyTopicPreferenceSnapshot,
  );

  return useMemo(() => parseTopicPreferenceSnapshot(snapshot), [snapshot]);
}

export function writeStoredTopicPreferences(
  topics: GeneratedPostTopic[],
): void {
  window.localStorage.setItem(topicPreferenceStorageKey, JSON.stringify(topics));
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
    return "[]";
  }

  return window.localStorage.getItem(topicPreferenceStorageKey) ?? "[]";
}

function readEmptyTopicPreferenceSnapshot(): string {
  return "[]";
}

function parseTopicPreferenceSnapshot(snapshot: string): GeneratedPostTopic[] {
  try {
    const parsedTopics = JSON.parse(snapshot) as unknown;

    if (Array.isArray(parsedTopics)) {
      return parsedTopics.filter(isGeneratedPostTopic);
    }
  } catch {
    return [];
  }

  return [];
}

function isGeneratedPostTopic(value: unknown): value is GeneratedPostTopic {
  return (
    typeof value === "string" &&
    (generatedPostTopics as readonly string[]).includes(value)
  );
}
