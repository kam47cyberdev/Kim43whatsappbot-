import { useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Search, X } from 'lucide-react';
import {
  ALL_COMMANDS,
  COMMAND_CATEGORIES,
  TOTAL_COMMANDS_COUNT,
  type BotCommand,
  type CommandCategoryId,
} from '../data/commands';

interface CommandDirectoryProps {
  onNotify: (message: string) => void;
}

const DEFAULT_VISIBLE_ALL_VIEW = 15;
const DEFAULT_VISIBLE_SINGLE_VIEW = 20;

export function CommandDirectory({ onNotify }: CommandDirectoryProps) {
  const [activeCategory, setActiveCategory] = useState<'all' | CommandCategoryId>('all');
  const [query, setQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<CommandCategoryId>>(
    () => new Set(),
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredCommands = useMemo(() => {
    return ALL_COMMANDS.filter((cmd) => {
      if (activeCategory !== 'all' && cmd.categoryId !== activeCategory) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        cmd.trigger.toLowerCase().includes(normalizedQuery) ||
        cmd.description.toLowerCase().includes(normalizedQuery) ||
        cmd.usage.toLowerCase().includes(normalizedQuery) ||
        cmd.categoryName.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [activeCategory, normalizedQuery]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<CommandCategoryId, BotCommand[]>();
    for (const cat of COMMAND_CATEGORIES) {
      map.set(cat.id, []);
    }
    for (const cmd of filteredCommands) {
      const bucket = map.get(cmd.categoryId);
      if (bucket) bucket.push(cmd);
    }
    return map;
  }, [filteredCommands]);

  const visibleCategories = useMemo(() => {
    return COMMAND_CATEGORIES.filter((cat) => {
      if (activeCategory !== 'all' && cat.id !== activeCategory) return false;
      const items = groupedByCategory.get(cat.id) ?? [];
      return items.length > 0;
    });
  }, [activeCategory, groupedByCategory]);

  function toggleCategoryExpand(categoryId: CommandCategoryId) {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  }

  async function handleCopyCommand(cmd: BotCommand) {
    try {
      await navigator.clipboard.writeText(cmd.trigger);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = cmd.trigger;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedId(cmd.id);
    onNotify(`Copied ${cmd.trigger} to clipboard`);
    window.setTimeout(() => {
      setCopiedId((current) => (current === cmd.id ? null : current));
    }, 1800);
  }

  function handleResetFilters() {
    setQuery('');
    setActiveCategory('all');
  }

  return (
    <section
      id="commands"
      aria-labelledby="commands-heading"
      className="bg-[#090E14]"
    >
      <div className="mx-auto w-full max-w-6xl px-6 pb-20 pt-8 lg:pb-24">
        {/* Section Header */}
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h2
              id="commands-heading"
              className="text-2xl font-semibold tracking-tight text-[#EFF5F2] sm:text-3xl"
            >
              Command directory
            </h2>
            <p className="mt-2.5 text-[15px] leading-relaxed text-[#9EB0B8]">
              Browse {TOTAL_COMMANDS_COUNT} commands across {COMMAND_CATEGORIES.length} categories. Click any copy icon to grab the command trigger instantly.
            </p>
          </div>

          <p className="shrink-0 font-mono text-xs text-[#7FD3AF] tabular-nums">
            Showing {filteredCommands.length} of {TOTAL_COMMANDS_COUNT} commands
          </p>
        </div>

        {/* Search + Category Filter Controls */}
        <div className="mt-8 space-y-5">
          <div className="relative max-w-xl">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6F8490]"
            />
            <label htmlFor="command-search" className="sr-only">
              Search commands
            </label>
            <input
              id="command-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search commands (e.g. .play, .reload, .birthday, summarize)…"
              className="w-full rounded-xl border border-[#223542] bg-[#0E1721] py-3 pl-10 pr-10 text-sm text-[#EFF5F2] placeholder:text-[#657985] transition-all focus:border-[#2CE38E]/70 focus:outline-none focus:ring-2 focus:ring-[#2CE38E]/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-[#8297A2] transition-colors hover:bg-[#192936] hover:text-[#EFF5F2]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Interactive Category Filter Buttons */}
          <div
            role="group"
            aria-label="Filter commands by category"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              aria-pressed={activeCategory === 'all'}
              className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-medium transition-all duration-150 ${
                activeCategory === 'all'
                  ? 'text-[#061116] font-semibold shadow-[0_6px_20px_-8px_rgba(44,227,142,0.55)]'
                  : 'border border-[#1E313D] bg-[#0D1620] text-[#9EB0B8] hover:border-[#2CE38E]/40 hover:text-[#EFF5F2]'
              }`}
              style={
                activeCategory === 'all'
                  ? { backgroundImage: 'linear-gradient(120deg, #2CE38E, #1AC6E8)' }
                  : undefined
              }
            >
              All ({TOTAL_COMMANDS_COUNT})
            </button>

            {COMMAND_CATEGORIES.map((category) => {
              const isActive = activeCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setActiveCategory(category.id)}
                  aria-pressed={isActive}
                  className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition-all duration-150 ${
                    isActive
                      ? 'text-[#061116] font-semibold shadow-[0_6px_20px_-8px_rgba(26,198,232,0.55)]'
                      : 'border border-[#1E313D] bg-[#0D1620] text-[#9EB0B8] hover:border-[#1AC6E8]/45 hover:text-[#EFF5F2]'
                  }`}
                  style={
                    isActive
                      ? { backgroundImage: 'linear-gradient(120deg, #2CE38E, #1AC6E8)' }
                      : undefined
                  }
                >
                  {category.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results */}
        {visibleCategories.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-[#1E313D] bg-[#0E1721] px-6 py-14 text-center">
            <p className="text-base font-semibold text-[#EFF5F2]">
              No commands match “{query.trim()}”
            </p>
            <p className="mt-1.5 text-sm text-[#8BA0AB]">
              Try a different trigger prefix, keyword, or reset your category filter.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn-brand-glow mt-5 inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl px-5 py-2 text-sm font-semibold text-[#061116]"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-12 space-y-14">
            {visibleCategories.map((category) => {
              const categoryCommands = groupedByCategory.get(category.id) ?? [];
              const isExpanded = expandedCategories.has(category.id) || Boolean(normalizedQuery);
              const defaultLimit =
                activeCategory === 'all' ? DEFAULT_VISIBLE_ALL_VIEW : DEFAULT_VISIBLE_SINGLE_VIEW;
              const displayedCommands = isExpanded
                ? categoryCommands
                : categoryCommands.slice(0, defaultLimit);
              const hasMoreToLoad = !normalizedQuery && categoryCommands.length > defaultLimit;

              return (
                <div key={category.id} className="scroll-mt-24">
                  <div className="flex flex-col gap-2 border-b border-[#1A2B36] pb-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h3 className="text-lg font-semibold tracking-tight text-[#EFF5F2]">
                        {category.name}
                      </h3>
                      <p className="mt-1 text-sm text-[#8BA0AB]">{category.description}</p>
                    </div>
                    <p className="shrink-0 font-mono text-xs text-[#788E99] tabular-nums">
                      Showing {displayedCommands.length} of {categoryCommands.length}
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {displayedCommands.map((cmd) => {
                      const isCopied = copiedId === cmd.id;
                      return (
                        <article
                          key={cmd.id}
                          className="group flex flex-col rounded-xl border border-[#1B2C37] bg-[#0D1620] p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2CE38E]/40 hover:bg-[#101C28] hover:shadow-[0_14px_30px_-20px_rgba(44,227,142,0.32)]"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h4 className="truncate font-mono text-[15px] font-semibold text-[#EFF5F2] transition-colors group-hover:text-[#5EEFB0]">
                                {cmd.trigger}
                              </h4>
                              <p className="mt-0.5 text-[11px] font-medium text-[#3AD4F0]">
                                {cmd.categoryName}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleCopyCommand(cmd)}
                              title={`Copy ${cmd.trigger}`}
                              aria-label={`Copy command ${cmd.trigger}`}
                              className={`inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-all duration-150 ${
                                isCopied
                                  ? 'border-[#2CE38E]/60 bg-[#2CE38E]/18 text-[#5EEFB0]'
                                  : 'border-[#223542] bg-[#091118] text-[#8FA4AF] hover:border-[#2CE38E]/50 hover:bg-[#13222F] hover:text-[#EFF5F2]'
                              }`}
                            >
                              {isCopied ? (
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>

                          <p className="mt-3 flex-1 text-sm leading-relaxed text-[#9EB0B8]">
                            {cmd.description}
                          </p>

                          <div className="mt-4 rounded-lg bg-[#091017] px-3 py-2 font-mono text-xs leading-relaxed text-[#BBD0DA] break-words">
                            <span className="sr-only">Usage example: </span>
                            {cmd.usage}
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {hasMoreToLoad && (
                    <div className="mt-6 flex justify-center">
                      <button
                        type="button"
                        onClick={() => toggleCategoryExpand(category.id)}
                        className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#233846] bg-[#0E1721] px-5 py-2.5 text-sm font-medium text-[#EFF5F2] transition-all duration-150 hover:border-[#2CE38E]/50 hover:bg-[#13222F]"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="h-4 w-4 text-[#9EB0B8]" aria-hidden="true" />
                            Show First {defaultLimit} in {category.shortLabel}
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-4 w-4 text-[#2CE38E]" aria-hidden="true" />
                            Load All {categoryCommands.length} in Category
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
