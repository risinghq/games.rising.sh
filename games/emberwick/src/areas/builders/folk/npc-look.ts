// ---- folk: one person's look ----------------------------------------------------------------------------------------------------
import { makeRng, shade } from "@/core/shared.js";
import type { EditorProps } from "../../types.js";
import { hexc } from "../../catalogue/colors.js";
import { hashStr } from "../../catalogue/ground.js";
import type { EditorLook } from "./looks.js";
import {
  CLOTHS,
  HAIRS,
  NPC_BOOTS,
  NPC_HAIR_STYLES,
  NPC_LOOKS,
  NPC_PANTS,
  NPC_RANDOM_HATS,
  SKINS,
} from "./looks.js";

const NPC_DRESS_CHANCE = 0.3,
  NPC_RANDOM_HAT_CHANCE = 0.25,
  NPC_DRESS_SHADE = 0.75;

type NpcPick = <T>(options: readonly T[]) => T;

// The draws are seeded by the person's id, so the same person is drawn the same way each time.
// The order of the draws, here and in npcLook, is part of that: do not reorder them.
function randomNpcLook(pick: NpcPick, chance: () => number): EditorLook {
  const look: EditorLook = {
    skin: pick(SKINS),
    hair: pick(HAIRS),
    hairStyle: pick(NPC_HAIR_STYLES),
    shirt: pick(CLOTHS),
    pants: pick(NPC_PANTS),
    boots: pick(NPC_BOOTS),
  };
  if (chance() < NPC_DRESS_CHANCE) look.dress = pick(CLOTHS);
  if (chance() < NPC_RANDOM_HAT_CHANCE) {
    look.hat = pick(NPC_RANDOM_HATS);
    look.hatC = pick(CLOTHS);
  }
  return look;
}

// Applies what the area text says (shirt, hair, hat) over the role's look.
function applyNpcOverrides(
  look: EditorLook,
  P: EditorProps,
  role: string,
  pick: NpcPick,
) {
  if (look.sleeve === "skin") look.sleeve = look.skin;
  if (P.shirt!) {
    look.shirt = hexc(P.shirt!);
    const roleSetsDress = NPC_LOOKS[role]?.dress;
    if (look.dress && !roleSetsDress)
      look.dress = shade(hexc(P.shirt!), NPC_DRESS_SHADE);
  }
  if (P.hair!) look.hair = hexc(P.hair!);
  if (!P.hat! || P.hat === "auto") return;
  if (P.hat! === "none") {
    delete look.hat;
    return;
  }
  look.hat = P.hat!;
  if (!look.hatC) look.hatC = pick(CLOTHS);
}

export function npcLook(P: EditorProps, key: string): EditorLook {
  const r = makeRng(hashStr(key)),
    pick: NpcPick = (options) => options[Math.floor(r() * options.length)]!,
    role = P.look! || "villager";
  const look = Object.assign(randomNpcLook(pick, r), NPC_LOOKS[role] || {});
  applyNpcOverrides(look, P, role, pick);
  return look;
}
