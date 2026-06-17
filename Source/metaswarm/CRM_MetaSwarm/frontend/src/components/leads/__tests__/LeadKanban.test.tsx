import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { LeadKanban } from "../LeadKanban";

// ---------------------------------------------------------------------------
// Types mirroring the backend API contract
// ---------------------------------------------------------------------------
interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  leadSource: string;
  qualificationStage: "NEW" | "MQL" | "SQL" | "UNQUALIFIED";
  leadScore: number;
  status: "ACTIVE" | "INACTIVE";
  companyName?: string;
  phone?: string;
  assignedRepId?: string;
}

interface KanbanColumn {
  stage: string;
  leads: Lead[];
  meta: { page: number; limit: number; total: number };
}

interface KanbanResponse {
  columns: KanbanColumn[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const EMPTY_KANBAN: KanbanResponse = {
  columns: [
    { stage: "NEW", leads: [], meta: { page: 1, limit: 25, total: 0 } },
    { stage: "MQL", leads: [], meta: { page: 1, limit: 25, total: 0 } },
    { stage: "SQL", leads: [], meta: { page: 1, limit: 25, total: 0 } },
    {
      stage: "UNQUALIFIED",
      leads: [],
      meta: { page: 1, limit: 25, total: 0 },
    },
  ],
};

const makeLead = (overrides: Partial<Lead> = {}): Lead => ({
  id: "lead-1",
  firstName: "Alice",
  lastName: "Smith",
  email: "alice@example.com",
  leadSource: "WEB",
  qualificationStage: "MQL",
  leadScore: 72,
  status: "ACTIVE",
  ...overrides,
});

function buildKanbanWith(lead: Lead): KanbanResponse {
  return {
    columns: EMPTY_KANBAN.columns.map((col) =>
      col.stage === lead.qualificationStage
        ? { ...col, leads: [lead] }
        : col
    ),
  };
}

// ---------------------------------------------------------------------------
// global.fetch mock setup
// ---------------------------------------------------------------------------
const mockFetch = jest.fn();

beforeEach(() => {
  mockFetch.mockReset();
  global.fetch = mockFetch;
});

function mockFetchSuccess(data: KanbanResponse) {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => data,
  });
}

function mockFetchError() {
  mockFetch.mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => ({ error: "Internal Server Error" }),
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("LeadKanban", () => {
  // 1. Renders 4 stage column labels
  it("renders all four stage column headers", async () => {
    mockFetchSuccess(EMPTY_KANBAN);

    render(<LeadKanban />);

    await waitFor(() => {
      expect(screen.getByText("NEW")).toBeInTheDocument();
      expect(screen.getByText("MQL")).toBeInTheDocument();
      expect(screen.getByText("SQL")).toBeInTheDocument();
      expect(screen.getByText("UNQUALIFIED")).toBeInTheDocument();
    });
  });

  // 2. Loading state
  it("shows a loading indicator while fetching", () => {
    // Never resolve — stays in loading state
    mockFetch.mockReturnValue(new Promise(() => {}));

    render(<LeadKanban />);

    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  // 3. Lead rendered in correct column
  it("renders a lead card inside the correct stage column", async () => {
    const lead = makeLead({ qualificationStage: "MQL" });
    mockFetchSuccess(buildKanbanWith(lead));

    render(<LeadKanban />);

    const mqlColumn = await screen.findByTestId("column-MQL");
    expect(mqlColumn).toBeInTheDocument();
    expect(mqlColumn).toHaveTextContent("Alice Smith");
  });

  // 4. Lead card shows full name
  it("displays firstName and lastName on a lead card", async () => {
    const lead = makeLead({ firstName: "Bob", lastName: "Jones" });
    mockFetchSuccess(buildKanbanWith(lead));

    render(<LeadKanban />);

    await screen.findByText("Bob Jones");
  });

  // 5. Lead card shows score
  it("displays the lead score on a lead card", async () => {
    const lead = makeLead({ leadScore: 88 });
    mockFetchSuccess(buildKanbanWith(lead));

    render(<LeadKanban />);

    await screen.findByText("88");
  });

  // 6. Empty column message
  it('shows "No leads" when a column has zero leads', async () => {
    mockFetchSuccess(EMPTY_KANBAN);

    render(<LeadKanban />);

    // All four columns are empty, so we expect at least one "No leads" message
    const emptyMessages = await screen.findAllByText(/no leads/i);
    expect(emptyMessages.length).toBeGreaterThanOrEqual(1);
  });

  // 7. Error state
  it("shows an error message when the API call fails", async () => {
    mockFetchError();

    render(<LeadKanban />);

    await screen.findByRole("alert");
  });

  // 8. Drag handles
  it("renders a drag handle on each lead card", async () => {
    const lead = makeLead();
    mockFetchSuccess(buildKanbanWith(lead));

    render(<LeadKanban />);

    const handles = await screen.findAllByTestId("drag-handle");
    expect(handles.length).toBeGreaterThanOrEqual(1);
  });
});
