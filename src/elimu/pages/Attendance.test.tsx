import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { termDays } from "../lib/curriculum";
import Attendance from "./Attendance";

vi.mock("../lib/api", () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
  ApiError: class ApiError extends Error {},
}));

import { api } from "../lib/api";

const learner = {
  id: "learner-1",
  name: "Test Learner",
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
};

const ctx = {
  session: { tenant: { name: "Test School" } },
  learners: [learner],
  learnersLoading: false,
  reloadLearners: vi.fn(),
  refreshSession: vi.fn(),
  stream: "All Streams",
  setStream: vi.fn(),
  query: "",
  setQuery: vi.fn(),
  route: "attendance",
  navigate: vi.fn(),
  selectedLearnerId: "",
  setSelectedLearnerId: vi.fn(),
  toast: vi.fn(),
  visibleLearners: [learner],
} as never;

describe("Attendance register", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue({ records: [] } as never);
    vi.mocked(api.post).mockResolvedValue({ ok: true } as never);
  });

  it("saves a clicked date cell against that date, not the prior selected date", async () => {
    const days = termDays();
    const firstDay = days[0];
    if (!firstDay) throw new Error("Expected at least one register date");
    render(<Attendance ctx={ctx} />);

    const learnerDays = await screen.findAllByRole("button", { name: /Test Learner on/ });
    const firstCell = learnerDays[0];
    if (!firstCell) throw new Error("Expected a register cell for the learner");
    fireEvent.click(firstCell);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/api/attendance", {
        items: [{ learnerId: learner.id, day: firstDay.iso, status: "absent" }],
      });
    });
  });
});
