// ---- editor dialogs: how areas are written -------------------------------------------------------------
import { escH, valuesOf } from "../../core/shared.js";
import type { EditorKind, EditorPropSpec } from "../../areas/types.js";
import { ACATS } from "../../areas/types.js";
import { AK } from "../../areas/catalogue/kinds.js";
import { edModal } from "./modal.js";

// The setting a kind lists in the help: its name and the range or shape it takes.
function helpSettingHtml(key: string, spec: EditorPropSpec): string {
  if (key === "rot") return "<code>rot 0–359</code>";
  if (key === "y") return "<code>y 0–12</code> (lift)";
  if (spec.t === "enum") {
    const options = spec.opts!;
    return `<code>${spec.bare ? options.join(" | ") : key + " " + options.join("|")}</code>`;
  }
  if (spec.t === "script") return '<code>say "…"</code> <code>reply "…"</code>';
  return `<code>${key}${helpValueShape(spec)}</code>`;
}

function helpValueShape(spec: EditorPropSpec): string {
  if (spec.t === "num" || spec.t === "int")
    return " " + spec.min + "–" + spec.max;
  if (spec.t === "size") return " WxD";
  if (spec.t === "color") return " #hex";
  if (spec.t === "points") return " x,z x,z…";
  if (spec.t === "lines" || spec.t === "text") return ' "…"';
  return "";
}

function helpKindHtml(kind: EditorKind): string {
  const keys = kind.korder
    .flatMap((key: string) => {
      const spec = kind.keys[key];
      return key === "at" || !spec ? [] : [helpSettingHtml(key, spec)];
    })
    .join(" ");
  const variants = kind.variants
    ? " <i>" + kind.variants.join(" | ") + "</i>"
    : "";
  const named = kind.named ? ' <i>"name"</i>' : "";
  return `<div class="ed-hk"><b>${kind.name}${variants}${named}</b><span>${escH(kind.desc)}</span><span class="ed-hkeys">${keys}</span></div>`;
}

function helpKindsHtml(): string {
  return ACATS.map(
    (category: string) =>
      `<h4>${category}</h4>` +
      valuesOf(AK)
        .filter((kind: EditorKind) => kind.cat === category)
        .map(helpKindHtml)
        .join(""),
  ).join("");
}

const HELP_WRITING_HTML = `
      <section>
        <p>Each area is a few lines of text. The first line names it and says where it is; every other line is one thing in it — <em>what</em> it is, then <em>where</em> and <em>how</em>.</p>
<pre class="ed-pre">area "Hollyhock Green" at 92, 40 radius 26 title "a hamlet"
house cottage "Rose Cottage" at 4, -6 rot 90 hearth lit
npc "Old Tam" at 2, -2 look farmer
  say "Fine evening for it."
  reply "Is it always this quiet?"
tree oak at -8, 10 scale 1.2
path width 2.4 points 0,0 10,4 20,4   # a comment</pre>
        <ul>
          <li><code>at 4, -6</code> — metres from the area’s middle: 4 east, 6 north. <b>South is +</b>, north is −.</li>
          <li><code>rot 90</code> — turns it. At 0 its front (a house’s door) faces south; 90 east; 180 north; 270 west.</li>
          <li>Indented lines carry on the line above: what people <code>say</code>, what signs read (<code>text</code>).</li>
          <li><code>#</code> starts a comment. Colours are <code>#rrggbb</code> or a name like <code>red</code>.</li>
          <li>Things can be named in quotes. Names of fires become their labels; a wayfire’s name shows on the travel map.</li>
        </ul>
        <h4>In the view</h4>
        <ul>
          <li>Click something on the left, then the ground. <kbd>R</kbd> turns it first. <kbd>Esc</kbd> stops.</li>
          <li>The dashed ring is the area’s edge. Put something just outside it and the ring grows to fit; inside another area’s ring, it joins that one instead.</li>
          <li>Paths, fences, walls, hedges and lanterns: click point by point, <kbd>Enter</kbd> to finish.</li>
          <li>Click to select, drag to move, <kbd>Del</kbd> to remove, <kbd>Ctrl</kbd>+<kbd>D</kbd> to copy, <kbd>Ctrl</kbd>+<kbd>Z</kbd> to undo.</li>
          <li>Drag empty ground to slide the view, right-drag to turn it, wheel to zoom. <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> and <kbd>Q</kbd> <kbd>E</kbd> work too; <kbd>T</kbd> looks straight down; <kbd>F</kbd> finds the selection.</li>
          <li><kbd>F2</kbd> opens and closes the editor. Everything saves in this browser as you go.</li>
        </ul>
      </section>`;

export function edHelp() {
  edModal(
    "How areas are written",
    `
    <div class="ed-help">${HELP_WRITING_HTML}
      <section class="ed-kinds"><h3>Everything you can place</h3>${helpKindsHtml()}</section>
    </div>`,
    true,
  );
}
