const ui010lifecycle = {
  status(s: string) {
    $("status").textContent = s;
  },

  // ---- title -------------------------------------------------------------------------------------
  ready() {
    const go = $("go") as HTMLButtonElement,
      nw = $("goNew"),
      save = readSave();
    go.disabled = false;
    $("goEdit").hidden = false;
    $("goRestore").hidden = false;
    if (save) {
      const m = save.q?.main ?? 0;
      go.textContent = "Continue";
      go.title = `${QUESTS.main.stages[m]?.short || "Harvest Eve"} · ${String(Math.floor(save.time || 17)).padStart(2, "0")}:${String(Math.floor(((save.time || 17) % 1) * 60)).padStart(2, "0")}`;
      UI.status(`Saved: ${go.title}`);
      nw.hidden = false;
      nw.onclick = () => {
        if (nw.dataset.armed) {
          clearSave();
          UI.begin(null);
        } else {
          nw.dataset.armed = "1";
          nw.textContent = "Start over? Click again";
          setTimeout(() => {
            delete nw.dataset.armed;
            nw.textContent = "New game";
          }, 3000);
        }
      };
      go.onclick = () => UI.begin(save);
    } else {
      go.textContent = "Begin";
      UI.status("");
      go.onclick = () => UI.begin(null);
    }
    go.focus({ preventScroll: true });
  },
  begin(save: { q?: { main?: number }; time?: number } | null) {
    if (!CAM.intro || ($("go") as HTMLButtonElement).disabled) return;
    AUDIO.init();
    CAM.intro = false;
    $("intro").classList.add("gone");
    $("hud").classList.remove("off");
    renderer.domElement.focus?.({ preventScroll: true });
    startGame(save);
    setTimeout(() => {
      if (!$("help").classList.contains("open")) {
        $("help").classList.add("tucked");
        $("helpToggle").classList.add("show");
      }
    }, 60000);
  },
  toTitle() {
    saveGame(true);
    location.reload();
  },

  init() {
    qsaAll("[data-time]").forEach((b: Element) => {
      const h = b as HTMLElement;
      h.addEventListener("click", () => {
        TIME.h = parseFloat(h.dataset.time!);
        h.blur();
      });
    });
    $("pauseBtn").addEventListener("click", (e: MouseEvent) => {
      TIME.paused = !TIME.paused;
      (e.currentTarget as HTMLElement).setAttribute("aria-pressed", String(TIME.paused));
      (e.currentTarget as HTMLElement).blur();
    });
    $("tCut").addEventListener("click", (e: MouseEvent) => {
      UI.toggleCutaway();
      (e.currentTarget as HTMLElement).blur();
    });
    $("tOcc").addEventListener("click", (e: MouseEvent) => {
      CUT.occ = !CUT.occ;
      (e.currentTarget as HTMLElement).setAttribute("aria-pressed", String(CUT.occ));
      (e.currentTarget as HTMLElement).blur();
    });
    $("tCol").addEventListener("click", (e: MouseEvent) => {
      const on = UI.toggleColliders();
      (e.currentTarget as HTMLElement).setAttribute("aria-pressed", String(on));
      (e.currentTarget as HTMLElement).blur();
    });
    $("dialog").addEventListener("click", (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("li")) return;
      dlgAdvance();
    });
    $("prompt").addEventListener("click", () => interact());
    $("helpToggle").addEventListener("click", (e: MouseEvent) => {
      const h = $("help");
      h.classList.toggle("open");
      (e.currentTarget as HTMLElement).setAttribute(
        "aria-expanded",
        String(h.classList.contains("open")),
      );
    });
    $("rotL").addEventListener("click", () => (CAM.yawT -= PI / 4));
    $("rotR").addEventListener("click", () => (CAM.yawT += PI / 4));
    $("tAct").addEventListener("click", () => {
      if (DLG.active) dlgAdvance();
      else interact();
    });
    $("tDash").addEventListener("click", () => dash());
    $("jBtn").addEventListener("click", (e: MouseEvent) => {
      UI.openJournal();
      (e.currentTarget as HTMLElement).blur();
    });
    $("mBtn").addEventListener("click", (e: MouseEvent) => {
      UI.openMap();
      (e.currentTarget as HTMLElement).blur();
    });
    $("mapBtn").addEventListener("click", () => UI.openMap());
    $("menuBtn").addEventListener("click", (e: MouseEvent) => {
      UI.openMenu();
      (e.currentTarget as HTMLElement).blur();
    });
    $("eBtn").addEventListener("click", (e: MouseEvent) => {
      (e.currentTarget as HTMLElement).blur();
      EDITOR.open();
    });
    $("mEdit").addEventListener("click", () => {
      UI.closeModals();
      EDITOR.open();
    });
    $("goEdit").addEventListener("click", () => {
      if (CAM.intro && !($("go") as HTMLButtonElement).disabled) {
        AUDIO.init();
        EDITOR.open({ fromTitle: true });
      }
    });
    // a save you can carry: browser storage can be lost, so the game copies out as a code and pastes back in
    $("mBackup").addEventListener("click", () => UI.openSaveCode());
    $("goRestore").addEventListener("click", () => {
      if (CAM.intro && !($("go") as HTMLButtonElement).disabled) UI.openSaveCode();
    });
    $("scCopy").addEventListener("click", async (e: MouseEvent) => {
      const b = e.currentTarget as HTMLElement,
        ta = $("scOut") as HTMLTextAreaElement;
      ta.select();
      let ok = false;
      try {
        await navigator.clipboard.writeText(ta.value);
        ok = true;
      } catch (er) {
        try {
          ok = document.execCommand("copy");
        } catch (er2) {
          ok = false;
        }
      }
      b.textContent = ok ? "Copied — keep it somewhere safe" : "Select the code and copy it";
    });
    $("scRestore").addEventListener("click", () => {
      const d = UI.parseSaveCode(($("scIn") as HTMLInputElement).value);
      if (!d) {
        $("scMsg").textContent = "That doesn’t look like an Emberwick save code.";
        return;
      }
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(d));
      } catch (er) {
        $("scMsg").textContent = "This browser won’t let the game keep a save here.";
        return;
      }
      G.started = false; // so nothing overwrites it on the way out
      location.reload();
    });
    $("tracker").addEventListener("click", () => UI.openJournal());
    for (const m of qsaAll(".modal")) {
      m.addEventListener("click", (e: MouseEvent) => {
        if (e.target === m || (e.target as HTMLElement).closest("[data-close]")) UI.closeModals();
      });
    }
    $("mResume").addEventListener("click", () => UI.closeModals());
    $("mJournal").addEventListener("click", () => UI.openJournal());
    $("mMap").addEventListener("click", () => UI.openMap());
    $("mMute").addEventListener("click", (e: MouseEvent) => {
      const m = AUDIO.toggleMute();
      (e.currentTarget as HTMLElement).setAttribute("aria-pressed", String(m));
      (e.currentTarget as HTMLElement).textContent = m ? "Sound off" : "Mute all";
    });
    $("mQuit").addEventListener("click", () => UI.toTitle());
    for (const [id, k] of [
      ["vMusic", "music"],
      ["vSfx", "sfx"],
      ["vAmb", "amb"],
    ] as const) {
      const el = $(id) as HTMLInputElement;
      try {
        const v = localStorage.getItem("emberwick.vol." + k);
        if (v !== null) {
          el.value = v;
          AUDIO.volume[k] = +v;
        }
      } catch (e) {}
      el.addEventListener("input", () => {
        AUDIO.setVolume(k, +el.value);
        try {
          localStorage.setItem("emberwick.vol." + k, el.value);
        } catch (e) {}
      });
    }
    $("bigmap").addEventListener("click", (e: MouseEvent) => UI.mapClick(e));
    $("bigmap").addEventListener("mousemove", (e: MouseEvent) => UI.mapHover(e));
    $("endWander").addEventListener("click", () => {
      $("ending").hidden = true;
      UI.fade(0, 1.5);
    });
    $("endTitleBtn").addEventListener("click", () => UI.toTitle());
    $("endAgain").addEventListener("click", () => loadFieldCheckpoint());
    const travel: [string, () => void][] = [
      ["Square", () => teleportParty(0, 10.4, PI)],
      ["Tower", () => teleportParty(-30, -24.5, PI)],
      ["Forge", () => teleportParty(25.5, 2.4, PI)],
      ["Cave mouth", () => teleportParty(MOUTH.x + 0.6, MOUTH.z + 6.5, PI)],
      ["Long Field", () => teleportParty(2, 105, -PI / 2)],
      ["Farm", () => teleportParty(30, 106, PI)],
      ["Fen", () => teleportParty(-112, 85, PI)],
      ["Stones", () => teleportParty(-112, -50, PI)],
      ["Barrow", () => teleportParty(-128, -38, -PI / 2)],
      ["Gloamwood", () => teleportParty(72, -20, PI)],
      ["Hollow", () => teleportParty(118, -76, PI)],
    ];
    for (const [n, fn] of travel) {
      const b = document.createElement("button");
      b.className = "btn";
      b.textContent = n;
      b.addEventListener("click", () => {
        fn();
        b.blur();
      });
      $("travel").appendChild(b);
    }
    HOOKS.enter.push((b, f) => {
      if (b) {
        UI.showBanner(b.name, `${b.sub} · ${b.floorNames[f] || "Floor " + (f + 1)}`);
        UI.partyBanter(b);
      }
    });
    HOOKS.floor.push((b, f) =>
      UI.showBanner(b!.name, `${b!.floorNames[f] || "Floor " + (f + 1)}`, true),
    );
  },
  toggleCutaway() {
    CUT.enabled = !CUT.enabled;
    $("tCut").setAttribute("aria-pressed", String(CUT.enabled));
    UI.toast(
      "View",
      CUT.enabled
        ? "Walls between you and the camera fade away."
        : "Walls, floors and roofs stay solid.",
      "info",
      2,
    );
  },
  togglePanel() {
    const p = $("panel");
    p.hidden = !p.hidden;
  },
  cycleTime() {
    const stops = [6.3, 12, 18.1, 22.5];
    const h = TIME.h;
    TIME.h = stops.find((s) => s > h + 0.05) ?? stops[0];
  },
  showBanner(name: string, sub: string, quick?: boolean) {
    $("bannerName").textContent = name;
    $("bannerSub").textContent = sub;
    const b = $("banner");
    b.classList.remove("show");
    void b.offsetWidth;
    b.classList.add("show");
    UI.bannerT = quick ? 2.2 : 3.6;
  },
  partyBanter(b: { id?: string }) {
    const lines = BANTER[b.id!];
    if (!lines || DLG.active || SCENE.active) return;
    const who = R() < 0.5 ? 1 : 2;
    if (lines[who - 1]) setTimeout(() => UI.bubble(PARTY[who], lines[who - 1], 3.6), 900);
    if (lines[2 - who] && R() < 0.6)
      setTimeout(() => UI.bubble(PARTY[3 - who], lines[2 - who], 3.6), 4300);
  },
  bubble(c: ActorEntity, text: string, dur = 3) {
    if (!c || !text) return;
    for (const b of UI.bubbles) if (b.c === c) b.el.remove();
    UI.bubbles = UI.bubbles.filter((b: { c: ActorEntity }) => b.c !== c);
    const el = document.createElement("div");
    el.className = "bubble" + (PARTY.includes(c as Character) ? " party" : "");
    el.textContent = curly(text);
    $("bubbles").appendChild(el);
    UI.bubbles.push({ c, el, t: dur });
  },
};
