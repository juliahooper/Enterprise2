/**
 * Writer mode (comments, highlights, suggestions) only exists in the team's
 * writer deployment. The public/submission build leaves this unset, which
 * strips writer notes from pages and turns the writer UI and API off.
 */
export const WRITER_MODE = process.env.NEXT_PUBLIC_WRITER_MODE === "on";
