/** The ticker: short lines that fade on their own. A toast with no `onTap` lets touches through to the battlefield. */
export function createToasts(
  toastsEl: HTMLElement,
): (msg: string, onTap?: () => void, cls?: string, ms?: number) => void {
  return (msg, onTap, cls = "", ms = 2200) => {
    const t = document.createElement("div");
    t.className = `toast ${cls}`;
    const tx = document.createElement("span");
    tx.className = "tx";
    tx.textContent = msg;
    t.appendChild(tx);
    if (onTap) t.addEventListener("click", onTap);
    else t.classList.add("passive");
    toastsEl.appendChild(t);
    // the ticker keeps two lines at most: the newest pushes the oldest out (a
    // waiting reader's 💡 hint outlives a burst of alerts)
    while (toastsEl.children.length > 2) {
      const kids = [...toastsEl.children].filter((c) => c !== t);
      const old =
        kids.find((c) => c.classList.contains("out")) ??
        kids.find((c) => !c.classList.contains("hint")) ??
        kids[0];
      old?.remove();
    }
    setTimeout(() => t.classList.add("out"), ms);
    setTimeout(() => t.remove(), ms + 500);
  };
}
