/**
 * Group B roster: used for the writer-mode name picker, the @author tag on
 * each section, and deciding who can accept suggestions.
 * Frontmatter `author` is free text ("Peter", "Ciarán Lynch (Path Lead)"),
 * so each person lists the aliases writers actually use.
 */

export type PathSlug = "founder" | "startup" | "mnc" | "not-for-profit";

export type Role =
  | "projectManager"
  | "productOwner"
  | "editorInChief"
  | "editor"
  | "webLead"
  | `pathLead:${PathSlug}`;

export interface TeamMember {
  id: string;
  name: string;
  aliases: string[];
  roles: Role[];
}

export const TEAM: TeamMember[] = [
  { id: "ahmad-waleed", name: "Ahmad Waleed", aliases: ["Waleed"], roles: ["editor"] },
  { id: "andy-cao", name: "Andy Cao", aliases: ["Andy"], roles: [] },
  { id: "nathan-dobbyn", name: "Nathan Dobbyn", aliases: ["Nathan"], roles: [] },
  { id: "hugh-feehan", name: "Hugh Feehan", aliases: ["Hugh", "Hugh F."], roles: ["pathLead:not-for-profit"] },
  { id: "oran-fleming", name: "Oran Fleming", aliases: ["Óran", "Oran"], roles: ["pathLead:startup"] },
  { id: "julia-hooper", name: "Julia Hooper", aliases: ["Julia"], roles: ["productOwner"] },
  { id: "peter-kennedy", name: "Peter Kennedy", aliases: ["Peter", "Peter K."], roles: ["pathLead:mnc"] },
  { id: "luca-knierim", name: "Luca Knierim", aliases: ["Luca"], roles: ["webLead"] },
  { id: "rory-linnane", name: "Rory Linnane", aliases: ["Rory"], roles: [] },
  { id: "ciaran-lynch", name: "Ciaran Lynch", aliases: ["Ciarán", "Ciarán Lynch", "Ciaran"], roles: ["pathLead:founder"] },
  { id: "sarah-mcdonagh", name: "Sarah McDonagh", aliases: ["Sarah"], roles: [] },
  { id: "rose-mcinerney", name: "Rose McInerney", aliases: ["Rosie", "Ro", "Rose"], roles: ["projectManager"] },
  { id: "cian-mcnamara", name: "Cian McNamara", aliases: ["Cian"], roles: ["editor"] },
  { id: "eoin-okelly", name: "Eoin O'Kelly", aliases: ["Eoin"], roles: [] },
  { id: "patrick-oshea", name: "Patrick Dominick O'Shea", aliases: ["Patrick", "Patrick O'Shea"], roles: ["editorInChief"] },
  { id: "sreejita-saha", name: "Sreejita Saha", aliases: ["Sreejita"], roles: [] },
];

function normalise(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/[^a-zA-Z' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function getMember(id: string): TeamMember | undefined {
  return TEAM.find((m) => m.id === id);
}

/**
 * Map a frontmatter author string to a roster member. Template placeholders
 * ("Your name") and unknown names return undefined.
 */
export function resolveAuthor(author: string | undefined): TeamMember | undefined {
  if (!author) return undefined;
  const wanted = normalise(author);
  if (!wanted) return undefined;
  return TEAM.find(
    (m) => normalise(m.name) === wanted || m.aliases.some((a) => normalise(a) === wanted),
  );
}

/** Who may accept or reject a suggestion on a section. */
export function canAccept(
  userId: string,
  section: { path: string; authorId?: string },
): boolean {
  const member = getMember(userId);
  if (!member) return false;
  if (section.authorId === userId) return true;
  return member.roles.some(
    (r) =>
      r === "editorInChief" ||
      r === "editor" ||
      r === "productOwner" ||
      r === `pathLead:${section.path}`,
  );
}
