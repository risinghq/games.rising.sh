// ---- editor dialogs: export ----------------------------------------------------------------------------
import { AREAS } from "../../areas/runtime/area-registry/registry.js";
import type { EditorDownloads } from "../types_state.js";
import { EDIT } from "../types_state.js";
import { edModal } from "./modal.js";

const EXPORT_FILE_NAME = "emberwick-areas.txt";
const EXPORT_BLOB_REVOKE_DELAY_MS = 2000;

function edAllText() {
  return AREAS.list.map((a) => a.text.replace(/\s*$/, "")).join("\n\n") + "\n";
}

// Saving a file: the claude.ai viewer offers it through its downloads capability (null there =
// not possible in this view). A copy of the page opened on its own has no window.claude and just
// uses a download link (undefined).
export function edDownloads() {
  if (!EDIT.dlP) {
    let promise: Promise<EditorDownloads | null | undefined> =
      Promise.resolve(undefined);
    try {
      if (window.claude && typeof window.claude.use === "function") {
        promise = (
          Promise.resolve(window.claude.use("downloads")) as Promise<
            EditorDownloads | null | undefined
          >
        ).catch(() => null);
      }
    } catch {
      promise = Promise.resolve(null);
    }
    EDIT.dlP = promise;
  }
  return EDIT.dlP;
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  }
}

function downloadAsLink(text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = EXPORT_FILE_NAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), EXPORT_BLOB_REVOKE_DELAY_MS);
}

function saveErrorCode(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error
    ? error.code
    : undefined;
}

// Saves through the viewer, which asks the player first. Returns false when the player declined.
async function saveThroughViewer(
  downloads: EditorDownloads,
  text: string,
  button: HTMLElement,
) {
  try {
    await downloads.save({ filename: EXPORT_FILE_NAME, data: text });
    button.textContent = "Saved";
  } catch (error: unknown) {
    const code = saveErrorCode(error);
    if (code === "declined") return;
    button.textContent =
      code === "rate_limited"
        ? "Try again in a moment"
        : "Can’t save here — copy it instead";
  }
}

async function downloadAreas(text: string, button: HTMLElement) {
  const downloads = await edDownloads();
  if (downloads) {
    await saveThroughViewer(downloads, text, button);
    return;
  }
  if (downloads === null || window.top !== window) return;
  downloadAsLink(text);
}

export function edExport() {
  const text = edAllText();
  const body = edModal(
    "Export your areas",
    `<p class="ed-mnote">All ${AREAS.list.length} of your areas as text. Keep it somewhere safe, or give it to a friend to import.</p><textarea class="ed-mtext" readonly spellcheck="false"></textarea><div class="ed-btns"><button class="go" data-x="copy">Copy to clipboard</button><button class="btn" data-x="dl">Download .txt</button></div>`,
  );
  const textarea = body.querySelector<HTMLTextAreaElement>("textarea")!;
  textarea.value = text;
  const downloadButton = body.querySelector<HTMLElement>('[data-x="dl"]')!;
  body.addEventListener("click", async (event) => {
    const target = event.target instanceof HTMLElement ? event.target : null;
    const action = target?.closest("[data-x]")?.getAttribute("data-x");
    if (action === "copy") {
      textarea.select();
      const copied = await copyToClipboard(text);
      if (target)
        target.textContent = copied ? "Copied" : "Select the text and copy it";
    }
    if (action === "dl") await downloadAreas(text, downloadButton);
  });
  // a framed page can't hand out files without the viewer's help; copying still works
  edDownloads().then((downloads) => {
    if (
      downloads === null ||
      (downloads === undefined && window.top !== window)
    ) {
      downloadButton.hidden = true;
    }
  });
}
