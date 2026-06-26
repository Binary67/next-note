import type { GeneratedPostTopic } from "./generated-post-types";

export const adjacentGeneratedPostTopics: Record<
  GeneratedPostTopic,
  GeneratedPostTopic[]
> = {
  AI: ["Programming", "Science", "Business"],
  Technology: ["Programming", "AI", "Security", "Science"],
  Programming: ["AI", "Security", "Technology"],
  Security: ["Programming", "Business", "Technology"],
  Startups: ["Business", "AI", "Technology"],
  Science: ["AI", "Technology", "Programming"],
  Business: ["Startups", "AI", "Security"],
};

export function readAdjacentGeneratedPostTopics(
  topics: GeneratedPostTopic[],
): GeneratedPostTopic[] {
  const preferredTopicSet = new Set(topics);
  const adjacentTopics = topics.flatMap(
    (topic) => adjacentGeneratedPostTopics[topic],
  );

  return Array.from(
    new Set(
      adjacentTopics.filter((topic) => !preferredTopicSet.has(topic)),
    ),
  );
}
