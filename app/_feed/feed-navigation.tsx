import type { ReactNode } from "react";
import {
  BookmarkIcon,
  HomeIcon,
  MenuIcon,
  SearchIcon,
  SparkIcon,
  UserIcon,
} from "./icons";
import type { PrimaryNavItem } from "./types";

type NavIcon = (props: { className?: string }) => ReactNode;

const navItems: { label: PrimaryNavItem; icon: NavIcon }[] = [
  { label: "Home", icon: HomeIcon },
  { label: "Explore", icon: SearchIcon },
  { label: "Interests", icon: SparkIcon },
  { label: "Saved", icon: BookmarkIcon },
  { label: "Profile", icon: UserIcon },
];

export function MobileHeader({
  onMenu,
  onProfile,
}: {
  onMenu: () => void;
  onProfile: () => void;
}) {
  return (
    <header className="app-glass sticky top-0 z-40 flex h-[68px] items-center justify-between border-b border-[var(--app-line-soft)] px-5 lg:hidden">
      <button
        className="flex size-11 items-center justify-center rounded-full text-[var(--app-text)] transition hover:bg-white focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
        type="button"
        aria-label="Open menu"
        onClick={onMenu}
      >
        <MenuIcon className="size-6" />
      </button>
      <h1 className="text-[1.28rem] font-semibold text-[var(--app-blue)]">
        Next Dispatch
      </h1>
      <button
        className="flex size-11 items-center justify-center rounded-full focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
        type="button"
        aria-label="Open profile"
        onClick={onProfile}
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-[var(--app-text)] text-sm font-semibold text-white ring-1 ring-black/5">
          F
        </span>
      </button>
    </header>
  );
}

export function DesktopSidebar({
  activeItem,
  onSelect,
}: {
  activeItem: PrimaryNavItem;
  onSelect: (item: PrimaryNavItem) => void;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col justify-between py-7 pr-5 lg:flex xl:w-[252px]">
      <div>
        <div className="mb-8 px-3 text-[1.45rem] font-semibold text-[var(--app-blue)]">
          Next Dispatch
        </div>
        <nav className="space-y-1.5" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeItem === item.label;

            return (
              <button
                key={item.label}
                className={`flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-left text-[0.95rem] font-medium transition focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)] ${
                  isActive
                    ? "bg-white text-[var(--app-text)] shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
                    : "text-[var(--app-muted-strong)] hover:bg-white/70 hover:text-[var(--app-text)]"
                }`}
                type="button"
                onClick={() => onSelect(item.label)}
              >
                <Icon
                  className={`size-5 ${
                    isActive
                      ? "text-[var(--app-blue)]"
                      : "text-[var(--app-muted)]"
                  }`}
                />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>

      <button
        className="flex items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-white/70 focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.14)]"
        type="button"
        onClick={() => onSelect("Profile")}
      >
        <span className="flex size-11 items-center justify-center rounded-full bg-[var(--app-text)] text-sm font-semibold text-white">
          F
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">Frank</span>
          <span className="block truncate text-sm text-[var(--app-muted)]">
            @creator
          </span>
        </span>
      </button>
    </aside>
  );
}

export function BottomNav({
  activeItem,
  onSelect,
}: {
  activeItem: PrimaryNavItem;
  onSelect: (item: PrimaryNavItem) => void;
}) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--app-line-soft)] bg-[var(--app-surface)] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-2 shadow-[0_-8px_24px_rgba(0,0,0,0.04)] lg:hidden"
      aria-label="Mobile navigation"
    >
      <div className="mx-auto grid max-w-[520px] grid-cols-5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeItem === item.label;

          return (
            <button
              key={item.label}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl text-[0.7rem] font-medium transition hover:text-[var(--app-blue)] focus:outline-none focus:ring-4 focus:ring-[rgba(0,113,227,0.12)] ${
                isActive
                  ? "text-[var(--app-blue)]"
                  : "text-[var(--app-muted)]"
              }`}
              type="button"
              onClick={() => onSelect(item.label)}
            >
              <span
                className={
                  isActive
                    ? "flex h-7 min-w-10 items-center justify-center rounded-full bg-[var(--app-blue-soft)]"
                    : "flex h-7 min-w-10 items-center justify-center"
                }
              >
                <Icon className="size-5" />
              </span>
              {item.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
