// ---- folk: the person kind ------------------------------------------------------------------------------------------------------
import { Character } from "@/chars/character.js";
import { say } from "@/dialog/dialogue.js";
import type {
  EditorHandle,
  EditorNpcCharacter,
  EditorPoint,
  EditorResolved,
} from "../../types.js";
import { AP } from "../../catalogue/prop-specs.js";
import { akind } from "../../catalogue/kind.js";
import { ystand } from "../../catalogue/ground.js";
import { NPC_HELLO, NPC_LOOKS } from "./looks.js";
import { npcLook } from "./npc-look.js";

const NPC_SIT_Y = 0.46,
  NPC_GROUND_SIT_Y = 0.12,
  NPC_PATROL_MIN_POINTS = 2;

const NPC_HATS = [
  "auto",
  "none",
  "hood",
  "cap",
  "straw",
  "wizard",
  "helmet",
  "kerchief",
  "chef",
  "veil",
];
const NPC_POSES = ["stand", "sit", "ground", "kneel", "lie"];
const NPC_ACTS = [
  "none",
  "wave",
  "hammer",
  "stir",
  "wipe",
  "read",
  "knit",
  "fish",
  "pray",
  "drink",
  "strum",
  "write",
  "warm",
  "point",
];

// "ground" sits low on the same pose as "sit".
function npcSeat(pose: string) {
  return pose === "ground"
    ? { pose: "sit", sitY: NPC_GROUND_SIT_Y }
    : { pose, sitY: NPC_SIT_Y };
}

function patrolRoute(
  h: EditorHandle,
  route: EditorPoint[],
): [number, number][] {
  const hdr = h.area.hdr!;
  return route.map(([x, z]): [number, number] => [hdr.x + x, hdr.z + z]);
}

function startPatrol(c: EditorNpcCharacter, route: [number, number][]) {
  const [start] = route;
  if (!start) return;
  c.mode = "patrol";
  c.wp = route;
  c.x = start[0];
  c.z = start[1];
  c.y = ystand(c.x, c.z);
  c.smoothY = c.y;
}

akind("npc", {
  cat: "Folk & beasts",
  icon: "person",
  label: "Person",
  desc: "Someone to talk to. Give them lines to say, and replies for you.",
  named: true,
  r: 0.5,
  lift: true,
  props: {
    title: AP.str(),
    look: AP.en("villager", Object.keys(NPC_LOOKS)),
    shirt: AP.col(null, { none: true }),
    hair: AP.col(null, { none: true }),
    hat: AP.en("auto", NPC_HATS),
    pose: AP.en("stand", NPC_POSES),
    act: AP.en("none", NPC_ACTS, { label: "doing" }),
    mode: AP.en("idle", ["idle", "wander", "patrol"]),
    roam: AP.num(4, 1, 20, 0.5, { label: "wander radius" }),
    route: { t: "points", def: null, rel: true, label: "patrol route" },
    talk: { t: "script", def: null },
    mutter: AP.lines({ label: "mutters" }),
  },
  build(h: EditorHandle, o: EditorResolved) {
    const P = o.P,
      talk = P.talk! && P.talk!.length ? P.talk! : null,
      seat = npcSeat(P.pose!);
    const c = new Character({
      id: h.fid,
      name: o.name || "Stranger",
      title: P.title!,
      x: o.x,
      z: o.z,
      y: o.y,
      face: o.ry,
      look: npcLook(P, h.fid),
      pose: seat.pose,
      sitY: seat.sitY,
      act: P.act! === "none" ? null : P.act!,
      lines: talk ? [] : NPC_HELLO[P.look!] || NPC_HELLO.villager,
      amb: P.mutter! && P.mutter!.length ? P.mutter!.slice() : undefined,
    }) as EditorNpcCharacter;
    if (P.pose! === "lie") c.yaw0 = o.ry;
    if (talk)
      c.talkFn = async () => {
        for (const [w, line] of talk)
          await say(w === "reply" ? "you" : c, line);
      };
    if (
      P.mode! === "patrol" &&
      P.route! &&
      P.route!.length >= NPC_PATROL_MIN_POINTS
    )
      startPatrol(c, patrolRoute(h, P.route!));
    else if (P.mode! === "wander") c.wander = P.roam!;
    h.group!.add(c.root);
  },
});
