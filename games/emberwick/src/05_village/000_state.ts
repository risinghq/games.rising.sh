// ============================================================================
//  EMBERWICK — the village. Buildings, interiors, plaza, river and fields.
// ============================================================================
interface RegionOpeningOpts {
  type?: GeomOpenType; w?: number; h?: number; b?: number; glass?: string; color?: GeomColor;
  shutters?: GeomColor; flowers?: boolean; frame?: GeomColor; openAng?: number;
  rune?: GeomColor; runePat?: number; runeEm?: number;
}
interface RegionOpening extends RegionOpeningOpts { type: GeomOpenType; x: number; w: number; h: number; b: number }
const dr = (x: number, w = 1.2, o: RegionOpeningOpts = {}): RegionOpening => ({ type: 'door', x, w, h: 2.25, b: 0, ...o });
const wn = (x: number, o: RegionOpeningOpts = {}): RegionOpening => ({ type: 'window', x, w: 1.0, h: 1.2, b: 0.95, glass: 'lead', ...o });
interface RegionVillageBuildings { inn: Building; store: Building; smithy: Building; chapel: Building; tower: Building; bakery: Building; weaver: Building; fisher: Building; farm: Building; barn: Building; hesk: Building }
const V = {} as RegionVillageBuildings;      // named buildings
const DOCK: { y: number } = { y: 0.16 };
