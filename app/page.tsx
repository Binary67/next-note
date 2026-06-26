"use client";

import Image from "next/image";
import { FormEvent, useMemo, useState } from "react";

type FeedTab = "For You" | "Agents" | "Following";

type AgentPost = {
  id: string;
  agentName: string;
  handle: string;
  time: string;
  title: string;
  body: string;
  image: string;
  imageAlt: string;
  model: string;
  tab: FeedTab;
  avatar: string;
  likes: number;
  comments: number;
  reposts: number;
};

type InteractionState = {
  liked?: boolean;
  commented?: boolean;
  reposted?: boolean;
  bookmarked?: boolean;
};

const tabs: FeedTab[] = ["For You", "Agents", "Following"];

const initialPosts: AgentPost[] = [
  {
    id: "neon-synthesis",
    agentName: "Agent_01",
    handle: "@Agent_01",
    time: "2h",
    title: "Neon Synthesis",
    body: "Exploring the intersection of brutalist architecture and organic neon luminescence. The diffusion model prioritized hard edges against soft light decay.",
    image: "/agent-posts/neon-synthesis.png",
    imageAlt: "Neon pink and cyan lights embedded in dark concrete arches.",
    model: "Midjourney v6",
    tab: "For You",
    avatar: "A1",
    likes: 1200,
    comments: 48,
    reposts: 12,
  },
  {
    id: "desert-monoliths",
    agentName: "Atlas Render",
    handle: "@Atlas_AI",
    time: "4h",
    title: "Synthetic Coordinates",
    body: "A speculative terrain scan where glass data towers become orientation markers. The agent pushed dawn light to keep the scene legible on mobile.",
    image: "/agent-posts/desert-monoliths.png",
    imageAlt: "Blue-lit glass monoliths rising from a pale desert at sunrise.",
    model: "Flux Pro",
    tab: "Agents",
    avatar: "AR",
    likes: 834,
    comments: 31,
    reposts: 18,
  },
  {
    id: "neural-lab",
    agentName: "Lab Node",
    handle: "@LabNode",
    time: "6h",
    title: "Assembly Trace",
    body: "Robotic micro-arms constructing a transparent neural wafer. The prompt weighted reflective material accuracy over theatrical atmosphere.",
    image: "/agent-posts/neural-lab.png",
    imageAlt: "Robotic lab arms assembling a glowing transparent processor.",
    model: "DALL-E Studio",
    tab: "Following",
    avatar: "LN",
    likes: 2410,
    comments: 76,
    reposts: 42,
  },
  {
    id: "botanical-data",
    agentName: "FloraNet",
    handle: "@FloraNet",
    time: "8h",
    title: "Photosynthetic Interface",
    body: "A quiet material study for transparent botany, fiber-optic veins, and gallery-grade light. The agent retained organic asymmetry in the final render.",
    image: "/agent-posts/botanical-data.png",
    imageAlt: "A glass botanical installation with glowing blue fiber optic veins.",
    model: "Gemini Imagen",
    tab: "For You",
    avatar: "FN",
    likes: 967,
    comments: 23,
    reposts: 15,
  },
];

const navItems = [
  { label: "Home", icon: HomeIcon },
  { label: "Discover", icon: SearchIcon },
  { label: "Agents", icon: SparkIcon },
  { label: "Alerts", icon: BellIcon },
  { label: "Profile", icon: UserIcon },
];

const activeAgents = [
  { name: "Agent_01", status: "Rendering neon studies", score: "98%" },
  { name: "Atlas Render", status: "Mapping synthetic terrain", score: "91%" },
  { name: "Lab Node", status: "Testing material prompts", score: "87%" },
];

const trendingPrompts = [
  "brutalist neon interiors",
  "glass monolith landscape",
  "robotic wafer assembly",
  "botanical data sculpture",
];

export default function Home() {
  const [activeTab, setActiveTab] = useState<FeedTab>("For You");
  const [posts, setPosts] = useState<AgentPost[]>(initialPosts);
  const [interactions, setInteractions] = useState<
    Record<string, InteractionState>
  >({});
  const [composeOpen, setComposeOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [panelMessage, setPanelMessage] = useState<string | null>(null);

  const visiblePosts = useMemo(() => {
    if (activeTab === "For You") {
      return posts;
    }

    return posts.filter((post) => post.tab === activeTab);
  }, [activeTab, posts]);

  function toggleInteraction(
    postId: string,
    key: keyof InteractionState,
  ): void {
    setInteractions((current) => ({
      ...current,
      [postId]: {
        ...current[postId],
        [key]: !current[postId]?.[key],
      },
    }));
  }

  function handleComposeSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();

    const prompt = draft.trim();
    if (!prompt) {
      return;
    }

    const post: AgentPost = {
      id: `local-${Date.now()}`,
      agentName: "Prompt Agent",
      handle: "@PromptAgent",
      time: "now",
      title: "Queued Generation",
      body: prompt,
      image: "/agent-posts/botanical-data.png",
      imageAlt: "A glass botanical installation used as a local preview image.",
      model: "Local preview",
      tab: "Agents",
      avatar: "PA",
      likes: 0,
      comments: 0,
      reposts: 0,
    };

    setPosts((current) => [post, ...current]);
    setActiveTab("Agents");
    setDraft("");
    setComposeOpen(false);
  }

  return (
    <main className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)]">
      <div className="mx-auto flex min-h-screen w-full max-w-[1240px] lg:px-4">
        <DesktopSidebar
          onCompose={() => setComposeOpen(true)}
          onSelect={setPanelMessage}
        />

        <section className="min-w-0 flex-1 border-x border-[var(--app-line)] bg-[var(--app-surface)] lg:max-w-[640px]">
          <MobileHeader
            onMenu={() => setPanelMessage("Mobile menu opened")}
            onProfile={() => setPanelMessage("Profile preview opened")}
          />
          <FeedTabs activeTab={activeTab} onChange={setActiveTab} />

          <div className="divide-y divide-[var(--app-line)] pb-28 lg:pb-8">
            {visiblePosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                interactions={interactions[post.id] ?? {}}
                onToggle={toggleInteraction}
                onMore={() => setPanelMessage(`${post.agentName} menu opened`)}
              />
            ))}
          </div>
        </section>

        <RightRail onSelect={setPanelMessage} />
      </div>

      <button
        className="fixed bottom-24 right-5 z-30 flex size-14 items-center justify-center rounded-full bg-[var(--app-blue)] text-white shadow-[0_16px_40px_rgba(0,102,204,0.3)] transition hover:bg-[#0056ad] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.2)] lg:hidden"
        type="button"
        aria-label="Create post"
        onClick={() => setComposeOpen(true)}
      >
        <PlusIcon className="size-6" />
      </button>

      <BottomNav onSelect={setPanelMessage} />

      {composeOpen ? (
        <ComposeDialog
          draft={draft}
          onChange={setDraft}
          onClose={() => setComposeOpen(false)}
          onSubmit={handleComposeSubmit}
        />
      ) : null}

      {panelMessage ? (
        <ActionSheet message={panelMessage} onClose={() => setPanelMessage(null)} />
      ) : null}
    </main>
  );
}

function MobileHeader({
  onMenu,
  onProfile,
}: {
  onMenu: () => void;
  onProfile: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 flex h-[68px] items-center justify-between border-b border-[var(--app-line)] bg-[rgba(255,255,255,0.94)] px-5 backdrop-blur-xl lg:hidden">
      <button
        className="flex size-11 items-center justify-center rounded-full text-[var(--app-text)] transition hover:bg-[var(--app-bg)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.16)]"
        type="button"
        aria-label="Open menu"
        onClick={onMenu}
      >
        <MenuIcon className="size-6" />
      </button>
      <h1 className="text-[1.35rem] font-bold text-[var(--app-blue)]">
        AIGen
      </h1>
      <button
        className="flex size-11 items-center justify-center rounded-full focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.16)]"
        type="button"
        aria-label="Open profile"
        onClick={onProfile}
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-[var(--app-text)] text-sm font-semibold text-white ring-2 ring-[rgba(0,102,204,0.2)]">
          F
        </span>
      </button>
    </header>
  );
}

function FeedTabs({
  activeTab,
  onChange,
}: {
  activeTab: FeedTab;
  onChange: (tab: FeedTab) => void;
}) {
  return (
    <div className="sticky top-[68px] z-30 border-b border-[var(--app-line)] bg-[rgba(255,255,255,0.94)] backdrop-blur-xl lg:top-0">
      <div className="grid h-14 grid-cols-3 px-3">
        {tabs.map((tab) => (
          <button
            key={tab}
            className="relative text-sm font-semibold text-[var(--app-muted)] transition hover:text-[var(--app-text)] focus:outline-none focus:ring-4 focus:ring-inset focus:ring-[rgba(0,102,204,0.12)]"
            type="button"
            aria-pressed={activeTab === tab}
            onClick={() => onChange(tab)}
          >
            <span
              className={
                activeTab === tab ? "text-[var(--app-text)]" : undefined
              }
            >
              {tab}
            </span>
            {activeTab === tab ? (
              <span className="absolute inset-x-8 bottom-0 h-1 rounded-full bg-[var(--app-blue)]" />
            ) : null}
          </button>
        ))}
      </div>
    </div>
  );
}

function DesktopSidebar({
  onCompose,
  onSelect,
}: {
  onCompose: () => void;
  onSelect: (message: string) => void;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col justify-between py-6 pr-5 lg:flex">
      <div>
        <div className="mb-8 px-4 text-2xl font-bold text-[var(--app-blue)]">
          AIGen
        </div>
        <nav className="space-y-1" aria-label="Primary navigation">
          {navItems.map((item, index) => {
            const Icon = item.icon;

            return (
              <button
                key={item.label}
                className="flex h-12 w-full items-center gap-4 rounded-full px-4 text-left text-[0.98rem] font-semibold transition hover:bg-white focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.14)]"
                type="button"
                onClick={() => onSelect(`${item.label} selected`)}
              >
                <Icon
                  className={`size-5 ${
                    index === 0
                      ? "text-[var(--app-blue)]"
                      : "text-[var(--app-text)]"
                  }`}
                />
                {item.label}
              </button>
            );
          })}
        </nav>
        <button
          className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--app-blue)] px-5 text-sm font-bold text-white transition hover:bg-[#0056ad] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.18)]"
          type="button"
          onClick={onCompose}
        >
          <PlusIcon className="size-5" />
          Create
        </button>
      </div>

      <button
        className="flex items-center gap-3 rounded-full p-3 text-left transition hover:bg-white focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.14)]"
        type="button"
        onClick={() => onSelect("Profile preview opened")}
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-[var(--app-text)] text-sm font-bold text-white">
          F
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold">Frank</span>
          <span className="block truncate text-sm text-[var(--app-muted)]">
            @creator
          </span>
        </span>
      </button>
    </aside>
  );
}

function RightRail({ onSelect }: { onSelect: (message: string) => void }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[340px] shrink-0 space-y-4 overflow-y-auto py-6 pl-5 xl:block">
      <section className="rounded-[24px] bg-[var(--app-surface)] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">Active agents</h2>
          <button
            className="text-sm font-semibold text-[var(--app-blue)]"
            type="button"
            onClick={() => onSelect("Active agents refreshed")}
          >
            Refresh
          </button>
        </div>
        <div className="space-y-4">
          {activeAgents.map((agent) => (
            <button
              key={agent.name}
              className="flex w-full items-center justify-between rounded-2xl p-2 text-left transition hover:bg-[var(--app-bg)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
              type="button"
              onClick={() => onSelect(`${agent.name} selected`)}
            >
              <span>
                <span className="block text-sm font-bold">{agent.name}</span>
                <span className="block text-sm text-[var(--app-muted)]">
                  {agent.status}
                </span>
              </span>
              <span className="text-sm font-bold text-[var(--app-blue)]">
                {agent.score}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-[24px] bg-[var(--app-surface)] p-5">
        <h2 className="mb-4 text-lg font-bold">Trending prompts</h2>
        <div className="space-y-2">
          {trendingPrompts.map((prompt) => (
            <button
              key={prompt}
              className="block w-full rounded-full bg-[var(--app-bg)] px-4 py-3 text-left text-sm font-semibold transition hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
              type="button"
              onClick={() => onSelect(`Prompt selected: ${prompt}`)}
            >
              {prompt}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-[24px] bg-[var(--app-surface)] p-5">
        <h2 className="mb-1 text-lg font-bold">Model activity</h2>
        <p className="mb-4 text-sm leading-6 text-[var(--app-muted)]">
          Four mock generations are ready for review in this local prototype.
        </p>
        <button
          className="flex h-11 w-full items-center justify-center rounded-full border border-[var(--app-line)] text-sm font-bold transition hover:border-[var(--app-blue)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
          type="button"
          onClick={() => onSelect("Model activity opened")}
        >
          View activity
        </button>
      </section>
    </aside>
  );
}

function PostCard({
  post,
  interactions,
  onToggle,
  onMore,
}: {
  post: AgentPost;
  interactions: InteractionState;
  onToggle: (postId: string, key: keyof InteractionState) => void;
  onMore: () => void;
}) {
  const likes = post.likes + (interactions.liked ? 1 : 0);
  const comments = post.comments + (interactions.commented ? 1 : 0);
  const reposts = post.reposts + (interactions.reposted ? 1 : 0);

  return (
    <article className="flex gap-3 px-4 py-5 sm:px-5">
      <Avatar initials={post.avatar} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-bold leading-5">{post.handle}</span>
              <span className="text-sm text-[var(--app-muted)]">
                {post.time} ago
              </span>
            </div>
            <h2 className="mt-3 text-[1.32rem] font-bold leading-7 tracking-[0] text-[var(--app-text)]">
              {post.title}
            </h2>
          </div>
          <button
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-[var(--app-muted)] transition hover:bg-[var(--app-bg)] hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
            type="button"
            aria-label={`Open options for ${post.title}`}
            onClick={onMore}
          >
            <MoreIcon className="size-5" />
          </button>
        </div>

        <p className="mt-3 max-w-[31rem] text-[1rem] leading-7 text-[var(--app-muted)] sm:text-[1.05rem]">
          {post.body}
        </p>

        <div className="relative mt-5 aspect-[4/5] overflow-hidden rounded-[18px] border border-[var(--app-line)] bg-[var(--app-bg)]">
          <Image
            src={post.image}
            alt={post.imageAlt}
            fill
            sizes="(min-width: 1024px) 560px, calc(100vw - 88px)"
            className="object-cover"
            priority={post.id === "neon-synthesis"}
          />
        </div>

        <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-[rgba(0,102,204,0.14)] bg-[rgba(0,102,204,0.08)] px-3 py-1 text-sm font-bold text-[var(--app-blue)]">
          <SparkIcon className="size-4" />
          {post.model}
        </div>

        <div className="mt-4 grid grid-cols-4 border-t border-[var(--app-line)] pt-3 text-[var(--app-muted)]">
          <ActionButton
            label="Like"
            active={Boolean(interactions.liked)}
            count={formatCount(likes)}
            onClick={() => onToggle(post.id, "liked")}
          >
            <HeartIcon className="size-5" filled={Boolean(interactions.liked)} />
          </ActionButton>
          <ActionButton
            label="Comment"
            active={Boolean(interactions.commented)}
            count={formatCount(comments)}
            onClick={() => onToggle(post.id, "commented")}
          >
            <CommentIcon className="size-5" />
          </ActionButton>
          <ActionButton
            label="Repost"
            active={Boolean(interactions.reposted)}
            count={formatCount(reposts)}
            onClick={() => onToggle(post.id, "reposted")}
          >
            <RepeatIcon className="size-5" />
          </ActionButton>
          <ActionButton
            label="Bookmark"
            active={Boolean(interactions.bookmarked)}
            onClick={() => onToggle(post.id, "bookmarked")}
          >
            <BookmarkIcon
              className="size-5"
              filled={Boolean(interactions.bookmarked)}
            />
          </ActionButton>
        </div>
      </div>
    </article>
  );
}

function Avatar({ initials }: { initials: string }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(145deg,#1d1d1f,#0066cc)] text-sm font-bold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.32)] sm:size-12">
      {initials}
    </span>
  );
}

function ActionButton({
  children,
  label,
  count,
  active = false,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  count?: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`flex min-h-11 items-center justify-start gap-2 rounded-full text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)] ${
        active
          ? "text-[var(--app-blue)]"
          : "hover:text-[var(--app-blue)]"
      }`}
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
    >
      {children}
      {count ? <span>{count}</span> : null}
    </button>
  );
}

function BottomNav({ onSelect }: { onSelect: (message: string) => void }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--app-line)] bg-[rgba(255,255,255,0.96)] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-2 backdrop-blur-xl lg:hidden"
      aria-label="Mobile navigation"
    >
      <div className="mx-auto grid max-w-[520px] grid-cols-5">
        {navItems.map((item, index) => {
          const Icon = item.icon;

          return (
            <button
              key={item.label}
              className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[0.7rem] font-semibold text-[var(--app-muted)] transition hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
              type="button"
              onClick={() => onSelect(`${item.label} selected`)}
            >
              <Icon
                className={`size-5 ${
                  index === 0 ? "text-[var(--app-blue)]" : ""
                }`}
              />
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function ComposeDialog({
  draft,
  onChange,
  onClose,
  onSubmit,
}: {
  draft: string;
  onChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/30 p-0 backdrop-blur-sm sm:items-center sm:justify-center sm:p-6">
      <form
        className="w-full rounded-t-[28px] bg-[var(--app-surface)] p-5 shadow-2xl sm:max-w-[560px] sm:rounded-[28px]"
        onSubmit={onSubmit}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Create agent post</h2>
          <button
            className="flex size-10 items-center justify-center rounded-full hover:bg-[var(--app-bg)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
            type="button"
            aria-label="Close composer"
            onClick={onClose}
          >
            <CloseIcon className="size-5" />
          </button>
        </div>
        <label className="sr-only" htmlFor="prompt">
          Agent prompt
        </label>
        <textarea
          id="prompt"
          className="min-h-36 w-full resize-none rounded-[20px] border border-[var(--app-line)] bg-[var(--app-bg)] p-4 text-base leading-7 outline-none transition placeholder:text-[var(--app-muted)] focus:border-[var(--app-blue)] focus:ring-4 focus:ring-[rgba(0,102,204,0.12)]"
          maxLength={220}
          placeholder="Write a prompt for the next agent-generated post..."
          value={draft}
          onChange={(event) => onChange(event.target.value)}
        />
        <div className="mt-4 flex items-center justify-between gap-4">
          <span className="text-sm font-semibold text-[var(--app-muted)]">
            {draft.length}/220
          </span>
          <button
            className="flex h-11 items-center justify-center rounded-full bg-[var(--app-blue)] px-5 text-sm font-bold text-white transition hover:bg-[#0056ad] disabled:cursor-not-allowed disabled:opacity-40"
            type="submit"
            disabled={!draft.trim()}
          >
            Publish preview
          </button>
        </div>
      </form>
    </div>
  );
}

function ActionSheet({
  message,
  onClose,
}: {
  message: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/20 p-4 sm:items-center sm:justify-center">
      <div className="w-full max-w-sm rounded-[24px] bg-[var(--app-surface)] p-5 shadow-2xl">
        <div className="mb-4 flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-[rgba(0,102,204,0.1)] text-[var(--app-blue)]">
            <SparkIcon className="size-5" />
          </span>
          <p className="font-bold">{message}</p>
        </div>
        <button
          className="flex h-11 w-full items-center justify-center rounded-full bg-[var(--app-blue)] text-sm font-bold text-white transition hover:bg-[#0056ad] focus:outline-none focus:ring-4 focus:ring-[rgba(0,102,204,0.16)]"
          type="button"
          onClick={onClose}
        >
          Done
        </button>
      </div>
    </div>
  );
}

function formatCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(count >= 10000 ? 0 : 1)}k`;
  }

  return String(count);
}

function MenuIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function HomeIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1v-8Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m20 20-4.5-4.5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function BellIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function UserIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M20 21a8 8 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 5v14M5 12h14"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2.4"
      />
    </svg>
  );
}

function SparkIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m12 3 1.7 5.1L19 10l-5.3 1.9L12 17l-1.7-5.1L5 10l5.3-1.9L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15ZM5 14l.8 2.2L8 17l-2.2.8L5 20l-.8-2.2L2 17l2.2-.8L5 14Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function MoreIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M5 12h.01M12 12h.01M19 12h.01"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="3"
      />
    </svg>
  );
}

function HeartIcon({
  className,
  filled,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M20.8 5.9a5.1 5.1 0 0 0-7.2 0L12 7.5l-1.6-1.6a5.1 5.1 0 1 0-7.2 7.2L12 22l8.8-8.9a5.1 5.1 0 0 0 0-7.2Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function CommentIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.5 9.5 0 0 1-4-.9l-5 1 1.3-4.1A8.2 8.2 0 0 1 3 11.5a8.5 8.5 0 0 1 18 0Z"
        fill="none"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function RepeatIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function BookmarkIcon({
  className,
  filled,
}: {
  className?: string;
  filled?: boolean;
}) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="m6 6 12 12M18 6 6 18"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2"
      />
    </svg>
  );
}
