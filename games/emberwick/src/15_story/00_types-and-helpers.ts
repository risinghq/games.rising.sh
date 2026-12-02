// ============================================================================
//  THE STORY — quests, the people of the vale and what they have to say.
//  (Scenes, memories and the night's events are in 16_scenes.js.)
// ============================================================================
type StoryID = string;
type StoryAct = 'A0' | 'A1' | 'A2' | 'A3' | 'F' | 'E';
type StoryPoint = { x: number; z: number; ug?: boolean };
type StoryXYZ = { x: number; y: number; z: number };
type StoryActor = ActorEntity & {
  headG?: THREE.Object3D; hx?: number; hz?: number; awake?: boolean;
  rig?: ActorRig; vy?: number;
  fieldCol?: CoreCircleCollider | null; carryItem?: unknown; _li?: number;
};
type StoryCharacter = Character & StoryActor;
type StoryFire = RegionKFire;
type StoryLamp = RegionLamp;
type StoryAnimal = ActorAnimal;
type StoryQuestAt = () => StoryPoint | null;
interface StoryQuestStage { short?: string; text: string | (() => string); log?: string; done?: boolean; at?: StoryQuestAt | null }
interface StoryQuest { title: string; side?: boolean; stages: StoryQuestStage[] }
interface StoryItem { id?: StoryID; name: string; note: string }
type StoryConversation = () => void | Promise<void>;
type StoryConversationFactory = (c: StoryCharacter) => StoryConversation | null;

const N = (id: StoryID): StoryCharacter | undefined => CHARS.find((c): c is StoryCharacter => c.id === id && c instanceof Character);
const BR = (): StoryCharacter => PARTY[1], EL = (): StoryCharacter => PARTY[2];
const act = (): StoryAct => { const m = q('main'); return G.ending ? 'E' : m < 1 ? 'A0' : m < 6 ? 'A1' : m < 12 ? 'A2' : m < 15 ? 'A3' : 'F'; };
const near = (x: number, z: number, r = 6): boolean => Math.hypot(player.x - x, player.z - z) < r;
const fireLit = (id: StoryID): boolean => !!fireById(id)?.lit;
