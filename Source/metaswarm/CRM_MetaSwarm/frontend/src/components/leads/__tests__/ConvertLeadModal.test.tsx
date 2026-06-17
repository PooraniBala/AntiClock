import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConvertLeadModal } from "../ConvertLeadModal";

// ---------------------------------------------------------------------------
// global.fetch mock setup
// ---------------------------------------------------------------------------
const mockFetch = jest.fn();

beforeEach(() => {
  mockFetch.mockReset();
  global.fetch = mockFetch;
});

function mockFetchSuccess() {
  mockFetch.mockResolvedValue({
    ok: true,
    json: async () => ({ success: true }),
  });
}

function mockFetchError(message = "Conversion failed") {
  mockFetch.mockResolvedValue({
    ok: false,
    status: 400,
    json: async () => ({ message }),
  });
}

// ---------------------------------------------------------------------------
// Default props
// ---------------------------------------------------------------------------
const defaultProps = {
  leadId: "lead-123",
  onSuccess: jest.fn(),
  onClose: jest.fn(),
};

function renderModal(props = defaultProps) {
  return render(<ConvertLeadModal {...props} />);
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe("ConvertLeadModal", () => {
  // 1. Renders with role="dialog" and "Convert Lead" heading
  it('renders with role="dialog" and "Convert Lead" heading', () => {
    renderModal();

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /convert lead/i })
    ).toBeInTheDocument();
  });

  // 2. Renders "Opportunity ID" input
  it('renders the "Opportunity ID" input', () => {
    renderModal();

    expect(
      screen.getByLabelText(/opportunity id/i)
    ).toBeInTheDocument();
  });

  // 3. Cancel button calls onClose
  it("calls onClose when Cancel button is clicked", async () => {
    const onClose = jest.fn();
    render(<ConvertLeadModal {...defaultProps} onClose={onClose} />);

    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // 4. Submit without opportunityId calls fetch with omitted opportunityId
  it("submits without opportunityId when input is empty", async () => {
    mockFetchSuccess();
    renderModal();

    await userEvent.click(screen.getByRole("button", { name: /convert/i }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/v1/leads/lead-123/convert",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        })
      );
    });
  });

  // 5. Submit with opportunityId sends it in body
  it("submits with opportunityId when input is filled", async () => {
    mockFetchSuccess();
    renderModal();

    await userEvent.type(
      screen.getByLabelText(/opportunity id/i),
      "opp-456"
    );
    await userEvent.click(screen.getByRole("button", { name: /convert/i }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/v1/leads/lead-123/convert",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ opportunityId: "opp-456" }),
        })
      );
    });
  });

  // 6. On success, calls onSuccess()
  it("calls onSuccess after successful submission", async () => {
    const onSuccess = jest.fn();
    mockFetchSuccess();
    render(<ConvertLeadModal {...defaultProps} onSuccess={onSuccess} />);

    await userEvent.click(screen.getByRole("button", { name: /convert/i }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
  });

  // 7. On API error, shows error message (role="alert")
  it("shows error message when API returns an error", async () => {
    mockFetchError("Lead conversion error");
    renderModal();

    await userEvent.click(screen.getByRole("button", { name: /convert/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Lead conversion error"
      );
    });
  });

  // 7b. On API error without message, shows fallback error text
  it("shows fallback error message when API returns error without message", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({}),
    });
    renderModal();

    await userEvent.click(screen.getByRole("button", { name: /convert/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Conversion failed");
    });
  });

  // 7c. On non-Error thrown (e.g. fetch rejects with a string), shows fallback
  it("shows fallback error when a non-Error is thrown", async () => {
    mockFetch.mockRejectedValue("network failure");
    renderModal();

    await userEvent.click(screen.getByRole("button", { name: /convert/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Conversion failed");
    });
  });

  // 8. Submit button is disabled while submitting
  it("disables the submit button while submitting", async () => {
    // Never resolves — keeps the component in submitting state
    mockFetch.mockReturnValue(new Promise(() => {}));
    renderModal();

    const convertButton = screen.getByRole("button", { name: /convert/i });
    await userEvent.click(convertButton);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /converting/i })
      ).toBeDisabled();
    });
  });
});
