"use client";

import type { CSSProperties } from "react";
import { useKart } from "@/lib/kart";
import { useSiteText } from "./SiteText";

/** Body colours too dark for black text (contrast below 4.5:1); they get white text. */
const WHITE_TEXT = new Set(["#2f6fd6", "#8a4fe0"]);

/** "Choose a path", painted in your kart's body colour. */
export function PickRoadButton() {
  const { body } = useKart();
  const label = useSiteText().home.buttons.choose_path;
  const style = { background: body, color: WHITE_TEXT.has(body.toLowerCase()) ? "#FFFFFF" : "#000000" } as CSSProperties;
  return (
    <a href="#map" className="pbtn pbtn-kart" style={style}>
      {label}
    </a>
  );
}
