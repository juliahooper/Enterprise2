"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { WRITER_MODE } from "@/lib/flags";
import { isComponentGame, type Interactive } from "@/lib/game/schema";
import { DecisionGame } from "./DecisionGame";

/** Hand-built simulators, by the `component:` name used in their YAML file. */
const SIMULATORS: Record<string, ComponentType> = {
  "runway-dilution": dynamic(() => import("./RunwayDilutionSim"), { ssr: false }),
  "mission-runway": dynamic(() => import("./MissionRunwaySim"), { ssr: false }),
};

function DraftNote({ by }: { by?: string }) {
  if (!WRITER_MODE || !by) return null;
  return (
    <aside className="writer-note draft-note">
      Draft game text written by {by}. The section author should review and rewrite it, then delete the{" "}
      <code>draft_by</code> line in the game&apos;s YAML file and update their <code>ai_use</code> declaration.
    </aside>
  );
}

export function InteractiveView({ game }: { game: Interactive }) {
  if (isComponentGame(game)) {
    const Sim = SIMULATORS[game.component];
    return (
      <section className="game" aria-label={game.title}>
        <DraftNote by={game.draft_by} />
        <h3 className="game-title">{game.title}</h3>
        {Sim ? <Sim /> : <p>This simulator isn&apos;t available yet.</p>}
      </section>
    );
  }
  return (
    <>
      <DraftNote by={game.draft_by} />
      <DecisionGame game={game} />
    </>
  );
}
