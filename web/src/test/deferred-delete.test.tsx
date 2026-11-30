import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import {
  useDeferredDelete,
  flushAllDeferredDeletes,
} from "@/hooks/useDeferredDelete";

interface HarnessProps {
  onCommit: (id: string) => void;
  onRestore: (id: string) => void;
  onRemove: (id: string) => void;
  delayMs?: number;
}

const DeferredDeleteHarness: React.FC<HarnessProps> = ({
  onCommit,
  onRestore,
  onRemove,
  delayMs = 4000,
}) => {
  const navigate = useNavigate();
  const [toastMsg, setToastMsg] = React.useState<{
    message: string;
    onUndo: () => void;
  } | null>(null);

  const { scheduleDelete } = useDeferredDelete({
    delayMs,
    onShowUndoToast: ({ message, onUndo }) => setToastMsg({ message, onUndo }),
    onDismissUndoToast: () => setToastMsg(null),
  });

  return (
    <div>
      <button
        type="button"
        onClick={() =>
          scheduleDelete({
            key: "food-1",
            label: "Rolled Oats removed",
            onOptimisticRemove: () => onRemove("food-1"),
            onRestore: () => onRestore("food-1"),
            onCommit: () => onCommit("food-1"),
          })
        }
      >
        Delete Item
      </button>
      <button type="button" onClick={() => navigate("/train")}>
        Navigate Away
      </button>
      {toastMsg && (
        <div role="status">
          <span>{toastMsg.message}</span>
          <button type="button" onClick={toastMsg.onUndo}>
            Undo
          </button>
        </div>
      )}
    </div>
  );
};

describe("useDeferredDelete & Undo Toast Lifecycle", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("defers commit until timeout expires and commits on timer completion", () => {
    const onRemove = vi.fn();
    const onRestore = vi.fn();
    const onCommit = vi.fn();

    render(
      <MemoryRouter initialEntries={["/fuel"]}>
        <DeferredDeleteHarness
          onRemove={onRemove}
          onRestore={onRestore}
          onCommit={onCommit}
          delayMs={4000}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Delete Item/i }));
    expect(onRemove).toHaveBeenCalledWith("food-1");
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.getByText(/Rolled Oats removed/i)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(4000);
    });

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith("food-1");
  });

  it("cancels commit and restores item when Undo is clicked", () => {
    const onRemove = vi.fn();
    const onRestore = vi.fn();
    const onCommit = vi.fn();

    render(
      <MemoryRouter initialEntries={["/fuel"]}>
        <DeferredDeleteHarness
          onRemove={onRemove}
          onRestore={onRestore}
          onCommit={onCommit}
          delayMs={4000}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Delete Item/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Undo$/i }));

    expect(onRestore).toHaveBeenCalledWith("food-1");
    expect(screen.queryByText(/Rolled Oats removed/i)).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("flushes pending delete immediately on pagehide event", () => {
    const onCommit = vi.fn();
    render(
      <MemoryRouter initialEntries={["/fuel"]}>
        <DeferredDeleteHarness
          onRemove={vi.fn()}
          onRestore={vi.fn()}
          onCommit={onCommit}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Delete Item/i }));
    expect(onCommit).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("flushes pending delete immediately on route change", () => {
    const onCommit = vi.fn();
    render(
      <MemoryRouter initialEntries={["/fuel"]}>
        <DeferredDeleteHarness
          onRemove={vi.fn()}
          onRestore={vi.fn()}
          onCommit={onCommit}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Delete Item/i }));
    expect(onCommit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Navigate Away/i }));
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("flushes pending delete immediately on sign-out flushAllDeferredDeletes trigger", () => {
    const onCommit = vi.fn();
    render(
      <MemoryRouter initialEntries={["/fuel"]}>
        <DeferredDeleteHarness
          onRemove={vi.fn()}
          onRestore={vi.fn()}
          onCommit={onCommit}
        />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Delete Item/i }));
    expect(onCommit).not.toHaveBeenCalled();

    act(() => {
      flushAllDeferredDeletes();
    });
    expect(onCommit).toHaveBeenCalledTimes(1);
  });
});
