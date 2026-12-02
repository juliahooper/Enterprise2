"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { isComponentGame, type Interactive } from "@/lib/game/schema";
import { DecisionGame } from "./DecisionGame";

/** Hand-built simulators, by the `component:` name used in their YAML file. */
const SIMULATORS: Record<string, ComponentType> = {
  "runway-dilution": dynamic(() => import("./RunwayDilutionSim"), { ssr: false }),
  "mission-runway": dynamic(() => import("./MissionRunwaySim"), { ssr: false }),
};

export function InteractiveView({ game }: { game: Interactive }) {
  if (isComponentGame(game)) {
    const Sim = SIMULATORS[game.component];
    return (
      <section className="game" aria-label={game.title}>
        <h3 className="game-title">{game.title}</h3>
        {Sim ? <Sim /> : <p>This simulator isn&apos;t available yet.</p>}
      </section>
    );
  }
  return <DecisionGame game={game} />;
}
