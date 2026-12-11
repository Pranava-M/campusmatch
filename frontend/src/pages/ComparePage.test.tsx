import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import type { CampusScore, CollegeDetail } from "../types";
import ComparePage from "./ComparePage";

function detail(id: number, name: string, placed: number, median: number, score: number): CollegeDetail {
  const parts = (["package", "placement", "talent", "trend", "quality"] as const).map((key, i) => ({
    key, label: key, points: [20, 18, 15, 6, 10][i] + (id === 2 ? 1 : 0), maxPoints: [30, 25, 20, 10, 15][i], explanation: "",
  }));
  return {
    college: { id, code: `C${id}`, name, city: "Coimbatore", state: "Tamil Nadu", latitude: 11, longitude: 77,
      naacGrade: null, nirfRank: 101, nirfRankLabel: "101-150", institutionType: null, established: null, dataNote: null },
    stats: [{ branch: "ALL_UG", year: 2024, graduating: 300, placed: 250, medianLpa: median, averageLpa: median,
      highestLpa: 0, higherStudies: 10, source: `https://example.org/${id}.pdf` }],
    score: {
      collegeId: id, name, score, verdict: "GOOD", verdictLabel: "Good match", components: parts,
      placementPercent: placed, medianLpa: median, offerPercentile: 0.6, expectedHires: 4, suggestedOfferLpa: 6,
      distanceKm: 10 + id, insights: [`${name} insight`],
    } as unknown as CampusScore,
  };
}

vi.mock("../api", () => ({
  api: {
    roles: () => Promise.resolve([{ code: "FRONTEND", name: "Frontend developer" }]),
    college: (id: number) => Promise.resolve(id === 1
      ? detail(1, "Alpha College", 92, 6.5, 70)
      : detail(2, "Beta College", 80, 7.5, 74)),
  },
}));

describe("compare page", () => {
  it("puts the campuses side by side and marks the best value in each row", async () => {
    render(
      <MemoryRouter initialEntries={["/app/compare?ids=1,2&role=FRONTEND&openings=10&offer=6.5"]}>
        <Routes><Route path="/app/compare" element={<ComparePage />} /></Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByRole("link", { name: "Alpha College" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Beta College" })).toBeInTheDocument();

    const placedRow = screen.getByText("Placed (latest batch)").closest("tr")!;
    expect(within(placedRow).getByText("92%")).toHaveClass("font-semibold");
    expect(within(placedRow).getByText("80%")).not.toHaveClass("font-semibold");

    const medianRow = screen.getByText("Median package").closest("tr")!;
    expect(within(medianRow).getByText("7.5 LPA")).toHaveClass("font-semibold");

    // equal values are not marked as "best"
    const beatsRow = screen.getByText("Your offer beats").closest("tr")!;
    expect(within(beatsRow).queryAllByLabelText("Best")).toHaveLength(0);
  });
});
