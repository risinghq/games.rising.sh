declare const __SIM_HASH__: string | undefined;
/** The sim this build plays (vite.config.ts; tools/arena/files.ts simHash), or null outside a Vite build. */
export const BUILD_SIM: string | null =
  typeof __SIM_HASH__ === "undefined" ? null : __SIM_HASH__;
declare const __VERSION_TAG__: string | null | undefined;
/** The version tag this build is (v11: the VERSION_TAG env at build time), or null (untagged builds, as on games.rising.sh). */
export const BUILD_TAG: string | null =
  typeof __VERSION_TAG__ === "undefined" ? null : __VERSION_TAG__;
