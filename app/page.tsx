import { FeedClient } from "@/app/_feed/feed-client";
import { readPostIndex } from "@/lib/generated-post-store";
import { connection } from "next/server";

export default async function Home() {
  await connection();

  const posts = await readPostIndex();

  return <FeedClient initialPosts={posts} />;
}
