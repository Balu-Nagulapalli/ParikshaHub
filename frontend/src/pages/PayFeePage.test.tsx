import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../api/client";
import { PayFeePage } from "./PayFeePage";

const api = vi.hoisted(() => ({
  createPayment: vi.fn(),
  getPayment: vi.fn(),
  reconcilePayment: vi.fn(),
}));
vi.mock("../api/payments", () => api);

describe("PayFeePage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sends only one payment request on a double-click", async () => {
    const user = userEvent.setup();
    let resolvePayment!: (value: unknown) => void;
    api.createPayment.mockReturnValue(
      new Promise((resolve) => {
        resolvePayment = resolve;
      }),
    );
    render(<PayFeePage />);
    await user.type(screen.getByLabelText("Applicant ID"), "APP-1");
    await user.dblClick(screen.getByRole("button", { name: "Pay ₹500" }));
    expect(api.createPayment).toHaveBeenCalledTimes(1);
    resolvePayment({ id: "pay-1", status: "SUCCEEDED", amount_paise: 50000 });
    expect(await screen.findByText("pay-1")).toBeInTheDocument();
  });

  it("polls a pending payment until it succeeds", async () => {
    vi.useFakeTimers();
    api.createPayment.mockResolvedValue({
      id: "pay-2",
      status: "PENDING",
      amount_paise: 50000,
    });
    api.getPayment
      .mockResolvedValueOnce({ id: "pay-2", status: "PENDING", amount_paise: 50000 })
      .mockResolvedValueOnce({ id: "pay-2", status: "SUCCEEDED", amount_paise: 50000 });
    render(<PayFeePage />);
    fireEvent.change(screen.getByLabelText("Applicant ID"), {
      target: { value: "APP-2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Pay ₹500" }));
    await vi.advanceTimersByTimeAsync(2_000);
    expect(api.getPayment).toHaveBeenCalledTimes(2);
    expect(screen.getByText("SUCCEEDED")).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("shows a friendly message when the request fails", async () => {
    api.createPayment.mockRejectedValue(new ApiError("Payment service is unavailable.", 503));
    render(<PayFeePage />);
    await userEvent.type(screen.getByLabelText("Applicant ID"), "APP-3");
    await userEvent.click(screen.getByRole("button", { name: "Pay ₹500" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Payment service is unavailable."),
    );
  });
});
