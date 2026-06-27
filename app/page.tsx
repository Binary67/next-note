import { FeedClient } from "@/app/_feed/feed-client";
import {
  readPostIndex,
  toPublicGeneratedPostIndexItem,
} from "@/lib/generated-post-store";
import { connection } from "next/server";

export default async function Home() {
  await connection();

  const posts = (await readPostIndex()).map(toPublicGeneratedPostIndexItem);

  return <FeedClient initialPosts={posts} />;
}
