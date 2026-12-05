import { BUILDINGS, ECONOMY } from "../sim/balance";
import { isTransport } from "../sim/infantry";
import type { BuildingKind, World } from "../sim/types";
import { isRooted } from "../core/controller";
import type { Controller } from "../core/controller";
import type { Chip } from "./chips";
import type { HudApi } from "./hud";

/** What the chip row needs from the rest of the HUD. */
interface ChipSources {
  api: HudApi;
  world: World;
  /** The anchor/pack chip for the selected Goliaths, if any. */
  goliathChip(narrow: boolean): Chip | null;
  /** Last Stand's "call the next wave" chip. */
  waveChip(): Chip | null;
}

/** Phones narrower than this get short chip labels so the squad chips fit on one row. */
const NARROW_PX = 400;

const clearChip = (ctrl: Controller): Chip => ({
  id: "clear",
  label: "✕",
  on: () => ctrl.clearSelection(),
});

/** A calldown is armed: tap the map to fire it (src/ui/powers.ts). */
function armedChips(armed: { label: string; cancel(): void }): Chip[] {
  return [
    { id: "target", label: armed.label, cls: "info", on: () => {} },
    { id: "untarget", label: "✕", cls: "warn", on: () => armed.cancel() },
  ];
}

/** The ghost's spot: build it here, or why not (src/game/placement-view.ts). */
function placingChips(ctrl: Controller, placing: BuildingKind): Chip[] {
  const why = ctrl.placementProblem();
  return [
    {
      id: "place",
      label: why ? `⚠ ${why}` : `✓ Place ${BUILDINGS[placing].name}`,
      cls: why ? "place bad" : "place go",
      on: () => ctrl.commitPlacement(),
    },
    { id: "cancel", label: "✕", cls: "warn", on: () => (ctrl.placing = null) },
  ];
}

/**
 * Is anyone in the selection a marcher for Move only? Unarmed Condors, lifts
 * and anchored Goliaths have no fights to skip. A sound duel counts the orders
 * on their way as already applied.
 */
function hasMarchers(ctrl: Controller, w: World): boolean {
  const lifting = ctrl.liftMembers();
  const ahead = ctrl.ahead();
  return [...ctrl.selectedUnits].some((id) => {
    const u = w.units.get(id);
    return (
      !!u &&
      !isTransport(u.kind) &&
      !lifting.has(id) &&
      !isRooted(ahead.unit(u))
    );
  });
}

/**
 * Loaded Condors can drop the squads where they are (a long-press on the map
 * drops them there); a lift in the air sets its Goliath down where it hovers.
 * On a phone the Unload or anchor chip takes Move only's place in a mixed
 * selection, so the row stays one row.
 */
function squadChips(
  ctrl: Controller,
  w: World,
  src: ChipSources,
  narrow: boolean,
): Chip[] {
  const aboard = ctrl.aboardSelected();
  const setDown = ctrl
    .liftsSelected()
    .some((g) => g.goliath!.lift!.phase === "carrying");
  const anchor = src.goliathChip(narrow);
  const unload = aboard > 0 || setDown;
  const chips: Chip[] = [
    {
      id: "stop",
      label: narrow && (unload || anchor) ? "■" : "■ Stop",
      on: () => ctrl.stopSelected(),
    },
  ];
  if (unload)
    chips.push({
      id: "unload",
      label: aboard > 0 ? `⇣ Unload ${aboard}` : "⇣ Set down",
      cls: "unload",
      on: () => ctrl.unloadSelected(),
    });
  if (anchor) chips.push(anchor);
  if (
    hasMarchers(ctrl, w) &&
    (!narrow || (!unload && !anchor) || ctrl.forceMove)
  )
    chips.push({
      id: "move",
      label: narrow ? "➜ Move" : "➜ Move only",
      active: ctrl.forceMove,
      on: () => (ctrl.forceMove = !ctrl.forceMove),
    });
  chips.push(clearChip(ctrl));
  return chips;
}

/** A selected building: sell it for a share of its cost, less as it is damaged (never the HQ). */
function buildingChips(ctrl: Controller, w: World, id: number): Chip[] {
  const b = w.buildings.get(id);
  const chips: Chip[] = [];
  if (b && b.kind !== "hq") {
    const refund = Math.floor(
      BUILDINGS[b.kind].cost *
        ECONOMY.sellRefund *
        (b.hp / BUILDINGS[b.kind].hp),
    );
    chips.push({
      id: "sell",
      label: `$ Sell +${refund}`,
      cls: "warn",
      on: () => ctrl.sellSelected(),
    });
  }
  chips.push(clearChip(ctrl));
  return chips;
}

/** Nothing selected: grab the army, or the idle part of it, or bring the next wave in early. */
function armyChips(
  ctrl: Controller,
  src: ChipSources,
  narrow: boolean,
): Chip[] {
  // (anchored Goliaths stay put: they're neither the army ⚔ grabs nor idle)
  const army = ctrl.armyIds().length;
  // units with no orders, when that's not simply everyone
  const idle = army > 0 ? ctrl.idleArmy() : [];
  const showIdle = idle.length > 0 && idle.length < army;
  const call = src.waveChip();
  const chips: Chip[] = [];
  if (army)
    chips.push({
      id: "army",
      label: narrow && (showIdle || call) ? "⚔ Army" : "⚔ Select army",
      on: () => ctrl.selectArmy(),
    });
  if (showIdle)
    chips.push({
      id: "idle",
      label: `💤 Idle ${idle.length}`,
      cls: "idle",
      on: () => ctrl.selectUnits(ctrl.idleArmy()),
    });
  if (call) chips.push(call);
  return chips;
}

/** The chips for what the player is doing right now: firing a calldown, placing, or holding a selection. */
export function contextChips(src: ChipSources): Chip[] {
  const ctrl = src.api.ctrl;
  const narrow = window.innerWidth < NARROW_PX;
  const armed = src.api.targetChip?.();
  if (armed) return armedChips(armed);
  if (ctrl.placing) return placingChips(ctrl, ctrl.placing);
  if (ctrl.spectator) return [];
  if (ctrl.selectedUnits.size > 0)
    return squadChips(ctrl, src.world, src, narrow);
  if (ctrl.selectedBuilding !== null)
    return buildingChips(ctrl, src.world, ctrl.selectedBuilding);
  return armyChips(ctrl, src, narrow);
}
