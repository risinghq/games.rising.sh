import type { StoryConversationFactory } from "../story/types-and-helpers.js";

// Conversation factories by character id. It starts empty so that dialog does not import the
// story: registerConversations() fills it at boot.
export const TALK: Record<string, StoryConversationFactory> = {};
