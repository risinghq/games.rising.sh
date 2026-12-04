import type { BandPlan, BandRole } from "../../link/transport";
import { MAPS, mapBansMutator } from "../../sim/maps";
import { MUTATOR_IDS, isMutatorId } from "../../sim/rules";
import type { Faction } from "../../sim/types";
import { mapCode, type DuelConfig } from "./frame";
import type { LinkQuality } from "./link-quality";
import type { LinkTiming } from "./link-timing";
import { RTT_MIN, confHash, delayFor, packetMs } from "./rules";
import type { HostOffer } from "./types";

/** Offers the host remembers for the freeze. */
const OFFERS_KEPT = 8;

/** A config and the hash both phones hold for it. */
export interface Agreed {
  config: DuelConfig;
  hash: number;
}

/** What the deal reads of the pairing around it. */
export interface DealLink {
  plan(): BandPlan;
  /** [hostNonce, guestNonce] once both are known. */
  nonces(): [number, number] | null;
}

export const otherSide = (f: Faction): Faction => (f === "blue" ? "red" : "blue");

/**
 * The config the two phones agree on. The host offers one once the link has
 * data for it and freezes on the first of its offers the guest hashes back;
 * the guest holds the host's newest config and agrees once the host's hash is
 * its own, then locks it at GO.
 */
export class Deal {
  /** Host: the config of the newest frame, recent distinct offers, and the frozen one. */
  private offer: Agreed | null = null;
  private offers: Agreed[] = [];
  private frozen: Agreed | null = null;
  /** Guest: the host's config from its newest frame, with the host's hash; locked at GO. */
  private held: Agreed | null = null;
  private locked: Agreed | null = null;

  constructor(
    private readonly role: BandRole,
    private readonly host: Required<HostOffer> | null,
    private readonly link: DealLink
  ) {}

  clear(): void {
    this.offer = null;
    this.offers = [];
    this.frozen = null;
    this.held = null;
    this.locked = null;
  }

  /** Host: the offer is frozen, so the frame says it and offerNow() has nothing more to do. */
  get isFrozen(): boolean {
    return this.frozen !== null;
  }

  /** Host: the config a frame carries, the frozen one else the newest offer. */
  get offered(): Agreed | null {
    return this.frozen ?? this.offer;
  }

  /** Host: freeze on a guest hash (from a frame that hears this phone) equal to any offer since the last restart. */
  freezeOn(hash: number): void {
    if (this.role !== "host" || this.frozen || hash === 0) return;
    const match = this.offers.find((o) => o.hash === hash);
    if (match) this.frozen = match;
  }

  /** Guest: the host's newest config, with its hash (kept once locked). */
  hold(config: DuelConfig, hash: number): void {
    if (this.role === "guest" && !this.locked) this.held = { config, hash };
  }

  /** Guest: GO commits to the agreed config. */
  lock(a: Agreed): void {
    if (this.role === "guest") this.locked = a;
  }

  /** The confHash this phone sends: its frozen or offered config (host), the config it holds from the host (guest); 0: none. */
  ownHash(): number {
    if (this.role === "host") return this.offered?.hash ?? 0;
    if (this.locked) return this.locked.hash;
    return this.held ? this.hashOf(this.held.config) : 0;
  }

  /** The config both phones hold: the host's once frozen; the guest's once the host's hash is its own. */
  agreed(): Agreed | null {
    if (this.role === "host") return this.frozen;
    if (this.locked) return this.locked;
    const h = this.held;
    if (!h) return null;
    const mine = this.hashOf(h.config);
    return mine !== 0 && mine === h.hash ? { config: h.config, hash: mine } : null;
  }

  /** Host: the config to offer now, once the guest hears it and D and fast have their data (nothing before). */
  offerNow(timing: LinkTiming, quality: LinkQuality, paired: boolean): void {
    const h = this.host!;
    const rtt = timing.rttMedian();
    // (a receiver's first packets after lock read low: robust waits for them to leave the windows, see ROBUST_WAIT_FRAMES)
    const mode = quality.verdict();
    if (!paired || timing.rttCount < RTT_MIN || rtt === null || mode === null) return;
    const config: DuelConfig = {
      mapId: h.map,
      mutators: h.mutators.slice(),
      delay: delayFor(rtt, packetMs(this.link.plan(), mode)),
      hostSide: h.hostSide,
      fast: mode === "fast"
    };
    const hash = this.hashOf(config);
    this.offer = { config, hash };
    if (!this.offers.some((o) => o.hash === hash)) {
      this.offers.push(this.offer);
      if (this.offers.length > OFFERS_KEPT) this.offers.shift();
    }
  }

  private hashOf(c: DuelConfig): number {
    const n = this.link.nonces();
    return n ? confHash(c, this.link.plan(), n[0], n[1]) : 0;
  }
}

/** The host's offer as the config will name it: the map's banned mutators dropped (as activeMutators() does), in the rules' order. */
export function hostOffer(offer: HostOffer | undefined): Required<HostOffer> {
  if (!offer) throw new RangeError("the host needs a map and mutators to offer");
  for (const id of offer.mutators) if (!isMutatorId(id)) throw new RangeError(`no mutator ${id}`);
  mapCode(offer.map); // (throws if no frame can name it)
  const def = MAPS.find((m) => m.id === offer.map);
  const mutators = MUTATOR_IDS.filter((id) => offer.mutators.includes(id) && !(def && mapBansMutator(def, id)));
  return { map: offer.map, mutators, hostSide: offer.hostSide ?? "blue" };
}
