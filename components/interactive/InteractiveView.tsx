"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { isComponentGame, type Interactive } from "@/lib/game/schema";
import { clearTopic, updateProgress } from "@/lib/progress";
import { ArcadeCabinet } from "../ArcadeCabinet";
import { DecisionGame } from "./DecisionGame";

type SimProps = { onComplete?: () => void };

/** Hand-built simulators, by the `component:` name used in their YAML file. */
const SIMULATORS: Record<string, ComponentType<SimProps>> = {
  "runway-dilution": dynamic(() => import("./RunwayDilutionSim"), { ssr: false }),
  "mission-runway": dynamic(() => import("./MissionRunwaySim"), { ssr: false }),
};

/** The marquee keeps it short: "Activity 1: Who Should Have Access?" -> "Who Should Have Access?" */
function marqueeTitle(title: string): string {
  return title.replace(/^activity\s*\d+\s*:\s*/i, "");
}

export function InteractiveView({
  game,
  checkpoint,
}: {
  game: Interactive;
  /** The topic this game belongs to: finishing it clears the checkpoint. */
  checkpoint?: { path: string; topic: string };
}) {
  const complete = () => {
    if (checkpoint) updateProgress((p) => clearTopic(p, checkpoint.path, checkpoint.topic));
  };

  if (isComponentGame(game)) {
    const Sim = SIMULATORS[game.component];
    return (
      <ArcadeCabinet title={marqueeTitle(game.title)}>
        <section className="game" aria-label={game.title}>
          <div className="game-hud">
            <h3 className="game-title">{game.title}</h3>
            <span className="game-hud-stage">Simulator</span>
          </div>
          {Sim ? <Sim onComplete={complete} /> : <p>This simulator isn&apos;t available yet.</p>}
        </section>
      </ArcadeCabinet>
    );
  }
  return (
    <ArcadeCabinet title={marqueeTitle(game.title)}>
      <DecisionGame game={game} onComplete={complete} />
    </ArcadeCabinet>
  );
}
