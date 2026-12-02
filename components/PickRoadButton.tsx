"use client";

import type { CSSProperties } from "react";
import { COPY } from "@/lib/copy";
import { useKart } from "@/lib/kart";

/** Body colours too dark for black text (contrast below 4.5:1); they get white text. */
const WHITE_TEXT = new Set(["#2f6fd6", "#8a4fe0"]);

/** "Pick your road", painted in your kart's body colour. */
export function PickRoadButton() {
  const { body } = useKart();
  const style = { background: body, color: WHITE_TEXT.has(body.toLowerCase()) ? "#FFFFFF" : "#000000" } as CSSProperties;
  return (
    <a href="#map" className="pbtn pbtn-kart" style={style}>
      {COPY.pickYourRoad}
    </a>
  );
}
