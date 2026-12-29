export type CommandCategoryId =
  | 'ai-assistant'
  | 'media-music'
  | 'downloads'
  | 'stickers-image'
  | 'group-management'
  | 'fun-games'
  | 'economy-leveling'
  | 'utilities'
  | 'search-reference'
  | 'privacy-security'
  | 'bot-system'
  | 'social-community';

export interface CommandCategory {
  id: CommandCategoryId;
  name: string;
  shortLabel: string;
  description: string;
}

export interface BotCommand {
  id: string;
  trigger: string;
  categoryId: CommandCategoryId;
  categoryName: string;
  description: string;
  usage: string;
}

export type RawCommandTuple = readonly [trigger: string, description: string, usage: string];

export function buildCategoryCommands(
  category: CommandCategory,
  rows: readonly RawCommandTuple[],
): BotCommand[] {
  return rows.map(([trigger, description, usage]) => ({
    id: `${category.id}:${trigger}`,
    trigger,
    categoryId: category.id,
    categoryName: category.name,
    description,
    usage,
  }));
}
