import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TagAutocompleteInput } from "../tag-autocomplete-input";
import { apiFetch } from "@/lib/api";
import { useState } from "react";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

describe("TagAutocompleteInput", () => {
  const DEBOUNCE_WAIT_MS = 350;
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function TestHarness() {
    const [value, setValue] = useState("M");
    return (
      <TagAutocompleteInput
        id="paper-tags"
        value={value}
        onChange={setValue}
        placeholder="タグ"
      />
    );
  }

  it("requests suggestions with 300ms debounce only when query has at least 2 chars", async () => {
    vi.mocked(apiFetch).mockResolvedValue(
      new Response(JSON.stringify({ tags: ["Machine Learning", "ML"] }), {
        status: 200,
      }),
    );

    render(<TestHarness />);

    expect(apiFetch).not.toHaveBeenCalled();

    const input = screen.getByPlaceholderText("タグ");
    fireEvent.change(input, { target: { value: "Ma" } });

    await waitFor(
      () => {
        expect(apiFetch).toHaveBeenCalledWith("/api/tags/suggest?q=Ma");
      },
      { timeout: 600 },
    );
  });

  it("uses cached results for the same prefix and supports keyboard selection", async () => {
    vi.mocked(apiFetch).mockResolvedValue(
      new Response(JSON.stringify({ tags: ["Machine Learning", "Math"] }), {
        status: 200,
      }),
    );

    const onChange = vi.fn();
    const { rerender } = render(
      <TagAutocompleteInput id="paper-tags" value="Ma" onChange={onChange} />,
    );

    await waitFor(
      () => {
        expect(apiFetch).toHaveBeenCalledTimes(1);
      },
      { timeout: 600 },
    );

    const input = screen.getByRole("textbox");
    fireEvent.focus(input);
    expect(
      await screen.findByRole("option", { name: "Machine Learning" }),
    ).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).toHaveBeenCalledWith("Machine Learning, ");

    rerender(
      <TagAutocompleteInput id="paper-tags" value="Ma" onChange={onChange} />,
    );
    await new Promise((resolve) => setTimeout(resolve, DEBOUNCE_WAIT_MS));
    expect(apiFetch).toHaveBeenCalledTimes(1);
    fireEvent.focus(screen.getByRole("textbox"));
    expect(
      screen.getByRole("option", { name: "Machine Learning" }),
    ).toBeInTheDocument();
  });

  it("closes the dropdown with Escape and exposes the active descendant", async () => {
    vi.mocked(apiFetch).mockResolvedValue(
      new Response(JSON.stringify({ tags: ["Machine Learning", "Math"] }), {
        status: 200,
      }),
    );

    render(
      <TagAutocompleteInput id="paper-tags" value="Ma" onChange={vi.fn()} />,
    );

    const input = screen.getByRole("textbox");
    expect(
      await screen.findByRole("option", { name: "Machine Learning" }),
    ).toBeInTheDocument();
    expect(input).toHaveAttribute(
      "aria-activedescendant",
      "paper-tags-suggestions-option-0",
    );

    fireEvent.keyDown(input, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });
    expect(input).not.toHaveAttribute("aria-activedescendant");
  });

  it("ignores stale suggestion responses for older queries", async () => {
    vi.useFakeTimers();
    let resolveFirst: ((value: Response) => void) | undefined;
    let resolveSecond: ((value: Response) => void) | undefined;

    vi.mocked(apiFetch)
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveFirst = resolve;
          }),
      )
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveSecond = resolve;
          }),
      );

    const { rerender } = render(
      <TagAutocompleteInput id="paper-tags" value="Ma" onChange={vi.fn()} />,
    );

    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_WAIT_MS);
    });
    expect(apiFetch).toHaveBeenNthCalledWith(1, "/api/tags/suggest?q=Ma");

    rerender(
      <TagAutocompleteInput id="paper-tags" value="Mat" onChange={vi.fn()} />,
    );

    await act(async () => {
      vi.advanceTimersByTime(DEBOUNCE_WAIT_MS);
    });
    expect(apiFetch).toHaveBeenNthCalledWith(2, "/api/tags/suggest?q=Mat");

    await act(async () => {
      resolveSecond?.(
        new Response(JSON.stringify({ tags: ["Math"] }), { status: 200 }),
      );
      await Promise.resolve();
    });

    expect(screen.getByRole("option", { name: "Math" })).toBeInTheDocument();

    await act(async () => {
      resolveFirst?.(
        new Response(JSON.stringify({ tags: ["Machine Learning"] }), {
          status: 200,
        }),
      );
      await Promise.resolve();
    });

    expect(
      screen.queryByRole("option", { name: "Machine Learning" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Math" })).toBeInTheDocument();
  });

  it("renders chips for all tags including the currently typing tag", () => {
    render(
      <TagAutocompleteInput
        id="paper-tags"
        value="AI, Ma"
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText("AI")).toBeInTheDocument();
    expect(screen.getByText("Ma")).toBeInTheDocument();
  });

  it("renders chips when tags are separated by full-width delimiters", () => {
    render(
      <TagAutocompleteInput
        id="paper-tags"
        value="AI，機械学習、深層学習"
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText("AI")).toBeInTheDocument();
    expect(screen.getByText("機械学習")).toBeInTheDocument();
    expect(screen.getByText("深層学習")).toBeInTheDocument();
  });
  it("wraps keyboard navigation and retains committed tags on selection", async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ tags: ["Math", "Machine Learning"] })));
    const onChange = vi.fn();
    render(<TagAutocompleteInput id="tags" value="AI, Ma" orgSlug="research" onChange={onChange} />);
    await screen.findByRole("option", { name: "Math" });
    expect(apiFetch).toHaveBeenCalledWith("/api/tags/suggest?q=Ma&orgSlug=research");
    const input = screen.getByRole("textbox");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input).toHaveAttribute("aria-activedescendant", "tags-suggestions-option-1");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input).toHaveAttribute("aria-activedescendant", "tags-suggestions-option-0");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "ArrowUp" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("AI, Math, ");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("selects by mouse without losing the input focus", async () => {
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ tags: ["Math"] })));
    const onChange = vi.fn();
    render(<TagAutocompleteInput id="tags" value="Ma" onChange={onChange} />);
    const option = await screen.findByRole("option", { name: "Math" });
    expect(fireEvent.mouseDown(option)).toBe(false);
    fireEvent.click(option);
    expect(onChange).toHaveBeenCalledWith("Math, ");
  });

  it.each(["http", "network", "malformed", "empty"])("clears suggestions after a %s response", async (failure) => {
    vi.useFakeTimers();
    vi.mocked(apiFetch).mockResolvedValueOnce(new Response(JSON.stringify({ tags: ["Math"] }))).mockImplementation(async () => {
      if (failure === "network") throw new Error("offline");
      if (failure === "http") return new Response("unavailable", { status: 503 });
      return new Response(JSON.stringify(failure === "malformed" ? { tags: "invalid" } : { tags: [] }));
    });
    const { rerender } = render(<TagAutocompleteInput id="tags" value="Ma" onChange={vi.fn()} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(350); });
    expect(screen.getByRole("option", { name: "Math" })).toBeInTheDocument();
    rerender(<TagAutocompleteInput id="tags" value="Other" onChange={vi.fn()} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(350); });
    expect(apiFetch).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(screen.queryByText("候補を取得中...")).not.toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
  });

  it("filters non-string suggestions and reuses cached queries after editing", async () => {
    vi.useFakeTimers();
    vi.mocked(apiFetch).mockResolvedValue(new Response(JSON.stringify({ tags: [null, 1, "Math"] })));
    const { rerender } = render(<TagAutocompleteInput id="tags" value="Ma" onChange={vi.fn()} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(350); });
    expect(screen.getAllByRole("option")).toHaveLength(1);
    rerender(<TagAutocompleteInput id="tags" value="M" onChange={vi.fn()} />);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    rerender(<TagAutocompleteInput id="tags" value="MA" onChange={vi.fn()} />);
    expect(screen.getByRole("option", { name: "Math" })).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledOnce();
    const input = screen.getByRole("textbox");
    fireEvent.blur(input);
    fireEvent.blur(input);
    await act(async () => { await vi.advanceTimersByTimeAsync(120); });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    fireEvent.focus(input);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    fireEvent.blur(input);
  });

});
