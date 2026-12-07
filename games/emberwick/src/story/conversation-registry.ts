import { TALK } from "../registry/talk.js";
import { TALK_LEADERS } from "./conversations-village-leaders/table.js";
import { TALK_VILLAGE } from "./conversations-village-people.js";
import { TALK_OUTSKIRTS } from "./conversations-outskirts.js";

export function registerConversations() {
  Object.assign(TALK, TALK_LEADERS, TALK_VILLAGE, TALK_OUTSKIRTS);
}
