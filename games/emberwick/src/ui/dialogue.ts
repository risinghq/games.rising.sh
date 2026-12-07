import { curly } from "./shared.js";
import { $ } from "../core/dom.js";
import { UI } from "../registry/ui.js";
import type {
  RulesDialogChoice,
  RulesDialogueSpeaker,
} from "../dialog/types.js";
import { DLG, pickChoice, speakerOf } from "../dialog/dialogue.js";

export const dialogueUI = {
  // ---- dialogue ---------------------------------------------------------------------------------------
  dlgLine(
    who: RulesDialogueSpeaker,
    text: string,
    _o = {} as Record<string, unknown>,
  ) {
    const sp = speakerOf(who),
      d = $("dialog");
    d.hidden = false;
    $("prompt").hidden = true;
    $("hud").classList.add("talking");
    d.classList.toggle("nar", sp.cls === "nar");
    const nm = $("dlgName");
    nm.textContent = sp.name;
    nm.className = "dialog-name " + sp.cls;
    $("dlgTitle").textContent = sp.title;
    $("dlgChoices").hidden = true;
    $("dlgMore").hidden = false;
    const el = $("dlgText");
    el.textContent = "";
    UI.dlgTyping = { text: curly(text), el, acc: 0 };
  },
  dlgChoices(list: RulesDialogChoice[] | null) {
    const ol = $("dlgChoices");
    if (!list) {
      ol.hidden = true;
      ol.innerHTML = "";
      $("dlgMore").hidden = false;
      return;
    }
    UI.finishTyping();
    $("dialog").hidden = false;
    $("hud").classList.add("talking");
    ol.innerHTML = "";
    list.forEach((c, i) => {
      const li = document.createElement("li");
      li.innerHTML = "";
      const sp = document.createElement("span");
      sp.textContent = curly(c.t as string);
      li.appendChild(sp);
      if (c.sub) {
        const s = document.createElement("small");
        s.textContent = curly(c.sub as string);
        sp.appendChild(s);
      }
      li.addEventListener("click", (e: MouseEvent) => {
        e.stopPropagation();
        pickChoice(i);
      });
      li.addEventListener("mouseenter", () => {
        DLG.sel = i;
        UI.selChoice();
      });
      ol.appendChild(li);
    });
    ol.hidden = false;
    $("dlgMore").hidden = true;
    UI.selChoice();
  },
  selChoice() {
    [...$("dlgChoices").children].forEach((li, i) =>
      li.classList.toggle("sel", i === DLG.sel),
    );
  },
  typing() {
    return !!UI.dlgTyping;
  },
  finishTyping() {
    if (UI.dlgTyping) {
      UI.dlgTyping.el.textContent = UI.dlgTyping.text;
      UI.dlgTyping = null;
    }
  },
  hideDialog() {
    $("dialog").hidden = true;
    UI.dlgTyping = null;
    $("dlgChoices").hidden = true;
    $("hud").classList.remove("talking");
  },
};
