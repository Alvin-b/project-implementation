import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ReportCard from "./ReportCard";

vi.mock("../lib/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

import { api } from "../lib/api";

const learners = [
  {
    id: "learner-a",
    name: "Learner A",
    gender: "Female",
    stream: "Grade 1 A",
    gradeLevel: "Grade 1",
    admissionNo: "A-001",
    nemisUpi: "",
    knecNo: "",
    guardianPhone: "",
    feeTotal: 0,
    feePaid: 0,
    feeBalance: 0,
    attendancePct: 100,
    boarding: false,
    admissionFeePaid: false,
    additionalFees: 0,
  },
  {
    id: "learner-b",
    name: "Learner B",
    gender: "Male",
    stream: "Grade 1 A",
    gradeLevel: "Grade 1",
    admissionNo: "B-002",
    nemisUpi: "",
    knecNo: "",
    guardianPhone: "",
    feeTotal: 0,
    feePaid: 0,
    feeBalance: 0,
    attendancePct: 100,
    boarding: false,
    admissionFeePaid: false,
    additionalFees: 0,
  },
];

function ReportCardHarness() {
  const [selectedLearnerId, setSelectedLearnerId] = useState("learner-a");
  const ctx = {
    session: { tenant: { name: "Test School" } },
    learners,
    learnersLoading: false,
    reloadLearners: vi.fn(),
    refreshSession: vi.fn(),
    stream: "All Streams",
    setStream: vi.fn(),
    query: "",
    setQuery: vi.fn(),
    route: "reportcard",
    navigate: vi.fn(),
    selectedLearnerId,
    setSelectedLearnerId,
    toast: vi.fn(),
    visibleLearners: learners,
  };
  return <ReportCard ctx={ctx as never} />;
}

describe("Report card learner switching", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockImplementation((path: string) => {
      if (path.includes("learner=learner-a")) {
        return Promise.resolve({
          marks: [
            { learnerId: "learner-a", subjectId: "math_p", score: 99, rubric: "EE", points: 4 },
          ],
          records: [],
        }) as never;
      }
      if (path.includes("module=competencies") && path.includes("learnerId=learner-a")) return Promise.resolve({ records: [{ id: "rating-a", learnerId: "learner-a", term: "Term 1", data: { ratings: { communication: "EE" }, values: { integrity: "ME" }, comment: "Steady progress." } }] }) as never;
      if (path.includes("learnerId=learner-a")) return Promise.resolve({ records: [] }) as never;
      return new Promise(() => {}) as never;
    });
  });

  it("clears the previous learner data and disables printing until the new learner finishes loading", async () => {
    render(<ReportCardHarness />);

    await screen.findAllByText('99');
    expect(screen.getByText("Communication & Collaboration")).toBeInTheDocument();
    expect(screen.getAllByText("EE").length).toBeGreaterThan(0);
    expect(screen.getByText("Steady progress.")).toBeInTheDocument();
    const printButton = screen.getByRole("button", { name: /Print Official Report Card/ });
    expect(printButton).toBeEnabled();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'learner-b' } });

    await waitFor(() => expect(printButton).toBeDisabled());
    expect(screen.queryByText("99")).not.toBeInTheDocument();
    expect(screen.getByText("Learner B")).toBeInTheDocument();
  });
});
