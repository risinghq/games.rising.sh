export type { FeedId, Meta, Rng, Clock, Rep, Prefs } from "./core.js";
export type {
  WeatherForecast,
  WeatherDay,
  WeatherScript,
  ArchetypeId,
  Weather,
} from "./weather.js";
export type {
  Loan,
  LedgerYear,
  LedgerHistory,
  Ledger,
  ShopId,
  HireId,
  ItemId,
  Consumable,
  Owned,
  Hires,
} from "./economy.js";
export type {
  PatchRowStock,
  PatchRowShiny,
  PatchRowPlan,
  PatchRowBy,
  FruitStage,
  PatchRowFruit,
  PatchRowRot,
  PatchRowLost,
  PatchRow,
  PatchBarnLot,
  PatchFad,
  PatchShiny,
  PatchVolunteer,
  PatchSwarm,
  PatchReportRowLost,
  PatchReportRow,
  PatchReportBarn,
  PatchReportTrucked,
  PatchReportOct,
  PatchReport,
  PatchShelfLast,
  PatchB,
  Patch,
} from "./patch.js";
export type {
  Plump,
  Haplotype,
  Genome,
  GeneticsSeedMother,
  GeneticsSeedFather,
  GeneticsSeed,
  GeneticsPollen,
  GeneticsPollenOffer,
  GeneticsSeedOffer,
  GeneticsOffer,
  Genetics,
} from "./genetics.js";
export type {
  GiantSeed,
  GiantFather,
  GiantPre,
  GiantDays,
  GiantMeasure,
  GiantCreak,
  GiantScarsBy,
  GiantResult,
  GiantSecret,
  GiantCrier,
  GiantLastRecord,
  GiantTipPending,
  GiantHistoryMeasure,
  GiantHistoryResult,
  GiantHistory,
  GiantMoving,
  GiantNotebookChoice,
  GiantNotebook,
  GiantWave,
  GiantPlant,
  Giant,
} from "./giant.js";
export type {
  SeasonFarmerTarget,
  SeasonFarmerTask,
  SeasonFarmerHome,
  SeasonFarmer,
  SeasonParking,
  SeasonRoad,
  SeasonWagonsStray,
  SeasonWagons,
  SeasonGran,
  SeasonDez,
  SeasonYou,
  SeasonReview,
  SeasonNext,
  SeasonDayBest,
  SeasonDay,
  SeasonTotalsWeekday,
  SeasonTotalsBind,
  SeasonTotals,
  SeasonCensus,
  CrowdEntry,
  FamilyWant,
  FamilyKid,
  FamilyBubble,
  FamilyCartItem,
  FamilyResume,
  Walker,
  Family,
  Car,
  SeasonPuff,
  SeasonGoat,
  SeasonRunaway,
  SeasonDecorator,
  SeasonPanic,
  Season,
} from "./season.js";
export type {
  Grade,
  Brow,
  LiftAuto,
  WatchPair,
  WatchResult,
  LiftResult,
  Standing,
  Prize,
  WeighoffStep,
  WeighoffStepOf,
  WeighoffEntry,
  WeighoffRival,
  WeighoffRivals,
  WeighoffRolls,
  WeighoffPrettyBoard,
  WeighoffPretty,
  WeighoffLine,
  WeighoffHistoryWinner,
  WeighoffHistory,
  WeighoffBest,
  WeighoffRecord,
  Weighoff,
} from "./weighoff.js";
export type {
  WinterEditionMarlene,
  WinterEdition,
  Winter,
  Scrapbook,
  FirstsCareer,
  Firsts,
} from "./winter.js";
export type {
  MischiefPin,
  MischiefVisit,
  MischiefMetBiscuitDig,
  MischiefMetSwarm,
  MischiefMet,
  MischiefLook,
  MischiefPorch,
  MischiefPamelaVisit,
  MischiefPamela,
  Mischief,
  PokesNote,
  PokesCount,
  Pokes,
} from "./mischief.js";
export type {
  CrawlRival,
  CrawlPick,
  CrawlGuesse,
  CrawlTapeGreen,
  CrawlTape,
  Crawl,
} from "./crawl.js";
export type {
  Glide,
  StoryDialog,
  StoryGoal,
  StoryLog,
  StoryReplay,
  Story,
} from "./story.js";
export type {
  EventsLast,
  EventsActiveData,
  EventsActive,
  EventsLog,
  EventsLogbook,
  EventsDelight,
  SlotKey,
  EventsSlot,
  EventsSlots,
  Events,
} from "./events.js";
import type { Clock, Meta, Prefs, Rep, Rng } from "./core.js";
import type { Crawl } from "./crawl.js";
import type { Hires, Ledger, Loan, Owned } from "./economy.js";
import type { Events } from "./events.js";
import type { Genetics } from "./genetics.js";
import type { Giant } from "./giant.js";
import type { Mischief, Pokes } from "./mischief.js";
import type { Patch } from "./patch.js";
import type { Season } from "./season.js";
import type { Story } from "./story.js";
import type { Weather } from "./weather.js";
import type { Weighoff } from "./weighoff.js";
import type { Firsts, Scrapbook, Winter } from "./winter.js";

export interface State {
  v: number;
  seed: number;
  meta: Meta;
  rng: Record<string, Rng>;
  clock: Clock;
  rep: Rep;
  unlocks: Record<string, boolean>;
  prefs: Prefs;
  weather: Weather;
  cash: number;
  loan: Loan;
  ledger: Ledger;
  owned: Owned;
  hires: Hires;
  patch: Patch;
  genetics: Genetics;
  giant: Giant;
  season: Season;
  weighoff: Weighoff;
  winter: Winter;
  scrapbook: Scrapbook[];
  firsts: Firsts;
  mischief: Mischief;
  pokes: Pokes;
  crawl: Crawl;
  story: Story;
  events: Events;
}
