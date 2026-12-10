import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { ScoreComponent } from "../types";
import { PartLegend, ScoreBar, VerdictTag } from "./ScoreParts";

const parts: ScoreComponent[] = [
  { key: "package", label: "Package", points: 24, maxPoints: 30, explanation: "" },
  { key: "placement", label: "Placement", points: 20, maxPoints: 25, explanation: "" },
  { key: "talent", label: "Talent pool", points: 20, maxPoints: 20, explanation: "" },
  { key: "trend", label: "Trend", points: 6, maxPoints: 10, explanation: "" },
  { key: "quality", label: "Quality", points: 12, maxPoints: 15, explanation: "" },
];

describe("score parts", () => {
  it("lists every part with its points", () => {
    render(<PartLegend components={parts} />);
    expect(screen.getByText("24/30")).toBeInTheDocument();
    expect(screen.getByText("20/20")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
  });

  it("shows the verdict label", () => {
    render(<VerdictTag verdict="OFFER_BELOW_MARKET" label="Offer below market" />);
    expect(screen.getByText("Offer below market")).toHaveClass("text-warn");
  });

  it("describes the whole score for screen readers", () => {
    render(<ScoreBar components={parts} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(
      "Package 24 of 30, Placement 20 of 25, Talent pool 20 of 20, Trend 6 of 10, Quality 12 of 15, total 82");
  });
});
