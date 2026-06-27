import {
  compareRankedPosts,
  type ExploreBucket,
  type ForYouBucket,
  type RankedPost,
} from "./ranking-scoring";

const forYouSlotPattern: ForYouBucket[] = [
  "direct",
  "direct",
  "direct",
  "direct",
  "direct",
  "direct",
  "direct",
  "adjacent",
  "adjacent",
  "discovery",
];

const exploreSlotPattern: Exclude<ExploreBucket, "direct">[] = [
  "adjacent",
  "adjacent",
  "bridge",
  "adjacent",
  "broader",
];

const forYouBucketOrder: ForYouBucket[] = ["direct", "adjacent", "discovery"];
const exploreBucketOrder: ExploreBucket[] = [
  "adjacent",
  "bridge",
  "broader",
  "direct",
];

export function mixForYouRankedPosts(
  rankedPosts: RankedPost<ForYouBucket>[],
): RankedPost<ForYouBucket>[] {
  const buckets = bucketRankedPosts(rankedPosts, forYouBucketOrder);

  return diversifyRankedPosts(
    mixRankedPosts(buckets, forYouSlotPattern, forYouBucketOrder, rankedPosts.length),
  );
}

export function mixExploreRankedPosts(
  rankedPosts: RankedPost<ExploreBucket>[],
): RankedPost<ExploreBucket>[] {
  const buckets = bucketRankedPosts(rankedPosts, exploreBucketOrder);

  return diversifyRankedPosts(
    mixRankedPosts(
      buckets,
      exploreSlotPattern,
      exploreBucketOrder,
      rankedPosts.length,
    ),
  );
}

function mixRankedPosts<TBucket extends string>(
  buckets: Record<TBucket, RankedPost<TBucket>[]>,
  slotPattern: readonly TBucket[],
  bucketOrder: readonly TBucket[],
  totalPosts: number,
): RankedPost<TBucket>[] {
  const cursors = createBucketCursors(bucketOrder);
  const mixedPosts: RankedPost<TBucket>[] = [];

  for (let index = 0; mixedPosts.length < totalPosts; index += 1) {
    const bucket = slotPattern[index % slotPattern.length];
    const nextPost =
      takeNextRankedPost(buckets, cursors, bucket) ??
      takeBestAvailableRankedPost(buckets, cursors, bucketOrder);

    if (nextPost) {
      mixedPosts.push(nextPost);
    }
  }

  return mixedPosts;
}

function diversifyRankedPosts<TBucket extends string>(
  rankedPosts: RankedPost<TBucket>[],
): RankedPost<TBucket>[] {
  const selectedIndexes = rankedPosts.map(() => false);
  const diversifiedPosts: RankedPost<TBucket>[] = [];

  while (diversifiedPosts.length < rankedPosts.length) {
    const nextIndex = findDiverseCandidateIndex(
      rankedPosts,
      diversifiedPosts,
      selectedIndexes,
    );

    selectedIndexes[nextIndex] = true;
    diversifiedPosts.push(rankedPosts[nextIndex]);
  }

  return diversifiedPosts;
}

function findDiverseCandidateIndex<TBucket extends string>(
  rankedPosts: RankedPost<TBucket>[],
  selectedPosts: RankedPost<TBucket>[],
  selectedIndexes: boolean[],
): number {
  const firstAvailableIndex = selectedIndexes.findIndex(
    (isSelected) => !isSelected,
  );

  if (selectedPosts.length < 2) {
    return firstAvailableIndex;
  }

  const [previousPost, currentPost] = selectedPosts.slice(-2);

  if (previousPost.primaryTopic !== currentPost.primaryTopic) {
    return firstAvailableIndex;
  }

  const diverseIndex = rankedPosts.findIndex(
    (post, index) =>
      !selectedIndexes[index] && post.primaryTopic !== currentPost.primaryTopic,
  );

  return diverseIndex === -1 ? firstAvailableIndex : diverseIndex;
}

function takeBestAvailableRankedPost<TBucket extends string>(
  buckets: Record<TBucket, RankedPost<TBucket>[]>,
  cursors: Record<TBucket, number>,
  bucketOrder: readonly TBucket[],
): RankedPost<TBucket> | undefined {
  let bestBucket: TBucket | undefined;
  let bestPost: RankedPost<TBucket> | undefined;

  bucketOrder.forEach((bucket) => {
    const post = buckets[bucket][cursors[bucket]];

    if (!post) {
      return;
    }

    if (!bestPost || compareRankedPosts(post, bestPost) < 0) {
      bestPost = post;
      bestBucket = bucket;
    }
  });

  return bestBucket
    ? takeNextRankedPost(buckets, cursors, bestBucket)
    : undefined;
}

function bucketRankedPosts<TBucket extends string>(
  rankedPosts: RankedPost<TBucket>[],
  bucketOrder: readonly TBucket[],
): Record<TBucket, RankedPost<TBucket>[]> {
  const buckets = bucketOrder.reduce(
    (nextBuckets, bucket) => {
      nextBuckets[bucket] = [];

      return nextBuckets;
    },
    {} as Record<TBucket, RankedPost<TBucket>[]>,
  );

  rankedPosts.forEach((post) => {
    buckets[post.bucket].push(post);
  });

  return buckets;
}

function createBucketCursors<TBucket extends string>(
  bucketOrder: readonly TBucket[],
): Record<TBucket, number> {
  return bucketOrder.reduce(
    (cursors, bucket) => {
      cursors[bucket] = 0;

      return cursors;
    },
    {} as Record<TBucket, number>,
  );
}

function takeNextRankedPost<TBucket extends string>(
  buckets: Record<TBucket, RankedPost<TBucket>[]>,
  cursors: Record<TBucket, number>,
  bucket: TBucket,
): RankedPost<TBucket> | undefined {
  const post = buckets[bucket][cursors[bucket]];

  if (post) {
    cursors[bucket] += 1;
  }

  return post;
}
