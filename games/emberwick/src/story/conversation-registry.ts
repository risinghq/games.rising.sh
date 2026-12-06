import type { StoryConversationFactory } from "./types-and-helpers.js";
import { TALK_LEADERS } from "./conversations-village-leaders/table.js";
import { TALK_VILLAGE } from "./conversations-village-people.js";
import { TALK_OUTSKIRTS } from "./conversations-outskirts.js";

export const TALK: Record<string, StoryConversationFactory> = {
  ...TALK_LEADERS,
  ...TALK_VILLAGE,
  ...TALK_OUTSKIRTS,
};
