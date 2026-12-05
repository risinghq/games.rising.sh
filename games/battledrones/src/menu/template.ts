/** The main menu's markup. The 🎲 card and its panel come from the RandomPanel that owns them. */
import { DIFFICULTY, type Difficulty } from "../sim/ai/commander";
import { MAPS } from "../sim/maps";
import { mapThumbUrl } from "../game/assets";
import { HELP_HTML } from "../ui/help";
import type { RandomPanel } from "./random-panel";

export function menuHtml(random: RandomPanel): string {
  const diffs = Object.keys(DIFFICULTY) as Difficulty[];
  return `
    <div class="keyart"></div>
    <button class="round menu-mute" id="menu-mute" title="Mute all">🔊</button>
    <div class="menu-inner">
      <h1 class="logo">BATTLE<br/><span>DRONES</span></h1>
      <div class="menu-side" id="menuside">
        <button class="rankbadge" id="rankbadge"></button>
        <div class="dailyop" id="dailyop"></div>
        <button class="mutbtn side"></button>
      </div>
      <p class="sub" id="sub"></p>
      <div class="seg modes" id="gmode">
        <button data-m="skirmish">⚔ Skirmish</button>
        <button data-m="survival">🛡 Last Stand</button>
        <button data-m="ops">🎖 Ops</button>
      </div>
      <p class="lsbest" id="lsbest" hidden></p>
      <p class="lsbest opsum" id="opsum" hidden></p>
      <div class="maps opcards" id="opcards" hidden></div>
      <p class="blurb opblurb" id="opblurb" hidden></p>
      <div class="maps" id="maps">
        ${MAPS.map(
          (m) => `
          <button class="mapcard" data-id="${m.id}">
            <img src="${mapThumbUrl(m.id)}" alt="" draggable="false" />
            <span class="mn">${m.name}</span>
            <span class="mb">${m.size}×${m.size} · ${m.players === 4 ? "4 players" : m.biome}</span>
            <span class="mbest" hidden></span>
            <span class="mstars" hidden></span>
          </button>`,
        ).join("")}
        ${random.cardHtml()}
      </div>
      ${random.panelHtml()}
      <p class="blurb" id="blurb"></p>
      <div class="seg" id="diff">
        ${diffs.map((d) => `<button data-d="${d}">${DIFFICULTY[d].label}</button>`).join("")}
      </div>
      <button class="mutbtn main"></button>
      <button class="cta big" id="play">▶ Play</button>
      <div class="row" id="duelrow" hidden>
        <button class="cta alt" id="play-online" disabled>🌐 Duel a friend online</button>
        <button class="cta alt" id="play-duel" disabled hidden>🔊 Duel a friend (sound)</button>
      </div>
      <div class="row">
        <button class="cta alt" id="play-spectate">🤖 Watch AI vs AI</button>
        <button class="cta alt" id="play-replay">🎬 Watch a replay</button>
        <button class="cta alt" id="howto">? How to play</button>
      </div>
      <div class="help" id="helpbox" hidden>${HELP_HTML}</div>
      <p class="credits">Art generated with OpenAI gpt-image-2.5 · sound synthesised live</p>
    </div>
  `;
}
