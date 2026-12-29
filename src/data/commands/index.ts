import { PART_1_CATEGORIES, PART_1_COMMANDS } from './part1.ts';
import { PART_2_CATEGORIES, PART_2_COMMANDS } from './part2.ts';
import { PART_3_CATEGORIES, PART_3_COMMANDS } from './part3.ts';
import type { BotCommand, CommandCategory, CommandCategoryId } from './types.ts';

export type { BotCommand, CommandCategory, CommandCategoryId } from './types.ts';

export const COMMAND_CATEGORIES: CommandCategory[] = [
  ...PART_1_CATEGORIES,
  ...PART_2_CATEGORIES,
  ...PART_3_CATEGORIES,
];

export const ALL_COMMANDS: BotCommand[] = [
  ...PART_1_COMMANDS,
  ...PART_2_COMMANDS,
  ...PART_3_COMMANDS,
];

export const TOTAL_COMMANDS_COUNT = ALL_COMMANDS.length;

export function getCommandsByCategory(categoryId: CommandCategoryId): BotCommand[] {
  return ALL_COMMANDS.filter((cmd) => cmd.categoryId === categoryId);
}
