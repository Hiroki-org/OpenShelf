import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NewCollectionPage from "../collections/new/page";
import { apiFetch } from "@/lib/api";

const push = vi.fn();
let authState: any;

vi.mock("@/components/auth-provider", () => ({
  useAuth: () => authState,
}));

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("NewCollectionPage", () => {
  const expectSlugStatus = (text: string, icon: string) => {
    const status = screen.getByText(
      (_content, element) =>
        element?.id === "slug-status" && element.textContent === text,
    );

    expect(status).toBeInTheDocument();
    expect(status.querySelector('[aria-hidden="true"]')).toHaveTextContent(icon);
  };

  const expectSlugAvailable = () => expectSlugStatus("✓ 使用可能", "✓");

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    push.mockReset();
    authState = { user: { id: "user-1" }, loading: false };
  });

  it("updates name and description counters with consistent warning thresholds", () => {
    render(<NewCollectionPage />);

    const name = screen.getByLabelText("name");
    const description = screen.getByLabelText("description");

    expect(name).toHaveAttribute("aria-describedby", "name-counter");
    expect(description).toHaveAttribute(
      "aria-describedby",
      "description-counter",
    );
    expect(screen.getByText("0/100")).toHaveAttribute("id", "name-counter");
    expect(screen.getByText("0/500")).toHaveAttribute(
      "id",
      "description-counter",
    );

    fireEvent.change(name, { target: { value: "x".repeat(89) } });
    expect(screen.getByText("89/100")).toHaveClass("text-gray-500");

    fireEvent.change(name, { target: { value: "x".repeat(90) } });
    expect(screen.getByText("90/100")).toHaveClass("text-red-500");
    expect(screen.getByText("90/100")).toHaveClass("dark:text-red-400");

    fireEvent.change(description, { target: { value: "x".repeat(449) } });
    expect(screen.getByText("449/500")).toHaveClass("text-gray-500");

    fireEvent.change(description, { target: { value: "x".repeat(450) } });
    expect(screen.getByText("450/500")).toHaveClass("text-red-500");
    expect(screen.getByText("450/500")).toHaveClass("dark:text-red-400");
  });

  it("slugifies the name, checks availability, and creates a user collection", async () => {
    vi.useFakeTimers();
    vi.mocked(apiFetch).mockImplementation(async (url, init) => {
      if (url === "/api/users/user-1/collections") {
        return new Response(JSON.stringify({ collections: [] }), {
          status: 200,
        });
      }

      if (url === "/api/collections" && init?.method === "POST") {
        return new Response(
          JSON.stringify({ collection: { slug: "lab-picks" } }),
          { status: 201 },
        );
      }

      throw new Error(`Unexpected request: ${String(url)}`);
    });

    render(<NewCollectionPage />);

    fireEvent.change(screen.getByLabelText("name"), {
      target: { value: "Lab Picks" },
    });

    expect(screen.getByLabelText("slug")).toHaveValue("lab-picks");

    await act(async () => {
      vi.advanceTimersByTime(400);
      await Promise.resolve();
    });

    expectSlugAvailable();

    vi.useRealTimers();
    fireEvent.click(screen.getByRole("button", { name: "作成" }));

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/users/user-1/c/lab-picks");
    });
  });

  it("shows a spinner while creating a collection", async () => {
    vi.useFakeTimers();
    let resolveCreate!: (value: Response) => void;
    vi.mocked(apiFetch).mockImplementation((url, init) => {
      if (url === "/api/users/user-1/collections") {
        return Promise.resolve(
          new Response(JSON.stringify({ collections: [] }), {
            status: 200,
          }),
        );
      }

      if (url === "/api/collections" && init?.method === "POST") {
        return new Promise((resolve) => {
          resolveCreate = resolve;
        });
      }

      return Promise.reject(new Error(`Unexpected request: ${String(url)}`));
    });

    const { container } = render(<NewCollectionPage />);

    fireEvent.change(screen.getByLabelText("name"), {
      target: { value: "Lab Picks" },
    });

    await act(async () => {
      vi.advanceTimersByTime(400);
      await Promise.resolve();
    });

    expectSlugAvailable();

    vi.useRealTimers();
    fireEvent.click(screen.getByRole("button", { name: "作成" }));

    expect(
      await screen.findByRole("button", { name: "作成中..." }),
    ).toBeDisabled();
    expect(
      container.querySelector('[aria-hidden="true"].animate-spin'),
    ).toBeInTheDocument();

    resolveCreate(
      new Response(JSON.stringify({ collection: { slug: "lab-picks" } }), {
        status: 201,
      }),
    );

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/users/user-1/c/lab-picks");
    });
  });

  it("keeps submit disabled while slug check is still idle (debounce not finished)", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url) => {
      if (url === "/api/users/user-1/collections") {
        return new Response(JSON.stringify({ collections: [] }), {
          status: 200,
        });
      }

      throw new Error(`Unexpected request: ${String(url)}`);
    });

    render(<NewCollectionPage />);

    fireEvent.change(screen.getByLabelText("name"), {
      target: { value: "Lab Picks" },
    });

    const submit = screen.getByRole("button", { name: "作成" });
    expect(submit).toBeDisabled();

    await waitFor(() => expectSlugAvailable());
    expect(submit).not.toBeDisabled();
  });

  it("resets slug availability when switching from user to org ownership", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url) => {
      if (url === "/api/users/user-1/collections") {
        return new Response(JSON.stringify({ collections: [] }), {
          status: 200,
        });
      }

      if (url === "/api/orgs/example-org/collections") {
        return new Response(JSON.stringify({ collections: [] }), {
          status: 200,
        });
      }

      throw new Error(`Unexpected request: ${String(url)}`);
    });

    render(<NewCollectionPage />);

    fireEvent.change(screen.getByLabelText("name"), {
      target: { value: "Lab Picks" },
    });

    const submit = screen.getByRole("button", { name: "作成" });
    await waitFor(() => expectSlugAvailable());
    expect(submit).not.toBeDisabled();

    fireEvent.click(screen.getByLabelText(/^org$/));

    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText("org slug"), {
      target: { value: "example-org" },
    });

    await waitFor(() => expectSlugAvailable());
    expect(submit).not.toBeDisabled();
  });

  it("requires an org slug for org-owned collections", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url) => {
      if (url === "/api/orgs/example-org/collections") {
        return new Response(JSON.stringify({ collections: [] }), {
          status: 200,
        });
      }

      throw new Error(`Unexpected request: ${String(url)}`);
    });

    render(<NewCollectionPage />);

    fireEvent.click(screen.getByLabelText(/^org$/));
    fireEvent.change(screen.getByLabelText("name"), {
      target: { value: "Lab Picks" },
    });

    const submit = screen.getByRole("button", { name: "作成" });
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText("org slug"), {
      target: { value: "example-org" },
    });

    await waitFor(() => expectSlugAvailable());
    expect(submit).not.toBeDisabled();
  });

  it("redirects guests to home", () => {
    authState = { user: null, loading: false };

    render(<NewCollectionPage />);

    expect(push).toHaveBeenCalledWith("/");
  });

  it("marks invalid slug formats and keeps submit disabled", async () => {
    render(<NewCollectionPage />);

    fireEvent.change(screen.getByLabelText("name"), {
      target: { value: "Lab Picks" },
    });
    fireEvent.change(screen.getByLabelText("slug"), {
      target: { value: "bad--slug" },
    });

    expect(
      await screen.findByText("※ 3-40文字, 英小文字/数字/ハイフン"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "作成" })).toBeDisabled();
  });

  it("marks taken slug status with decorative icon hidden from assistive tech", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url) => {
      if (url === "/api/users/user-1/collections") {
        return new Response(
          JSON.stringify({ collections: [{ slug: "lab-picks" }] }),
          { status: 200 },
        );
      }

      throw new Error(`Unexpected request: ${String(url)}`);
    });

    render(<NewCollectionPage />);

    fireEvent.change(screen.getByLabelText("name"), {
      target: { value: "Lab Picks" },
    });

    await waitFor(() => expectSlugStatus("✗ 使用済み", "✗"));
    expect(screen.getByRole("button", { name: "作成" })).toBeDisabled();
  });

  it("shows API error when create fails", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url, init) => {
      if (url === "/api/users/user-1/collections") {
        return new Response(JSON.stringify({ collections: [] }), {
          status: 200,
        });
      }
      if (url === "/api/collections" && init?.method === "POST") {
        return new Response(JSON.stringify({ error: "already exists" }), {
          status: 409,
        });
      }
      throw new Error(`Unexpected request: ${String(url)}`);
    });

    render(<NewCollectionPage />);

    fireEvent.change(screen.getByLabelText("name"), {
      target: { value: "Lab Picks" },
    });

    await waitFor(() => expectSlugAvailable());
    fireEvent.click(screen.getByRole("button", { name: "作成" }));

    expect(await screen.findByText("already exists")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
  it.each(["success", "http", "network"])("handles organization collection creation: %s", async (result) => {
    vi.useFakeTimers();
    vi.mocked(apiFetch).mockImplementation(async (url) => {
      if (String(url).startsWith("/api/orgs/")) return new Response(JSON.stringify({ collections: [] }));
      if (result === "network") throw new Error("offline");
      return new Response(JSON.stringify(result === "success" ? { collection: { slug: "research" } } : {}), { status: result === "http" ? 500 : 201 });
    });
    render(<NewCollectionPage />);
    fireEvent.click(screen.getByLabelText(/^org$/));
    fireEvent.change(screen.getByLabelText("org slug"), { target: { value: "Research" } });
    fireEvent.change(screen.getByLabelText("name"), { target: { value: " Research " } });
    fireEvent.change(screen.getByLabelText("description"), { target: { value: " Artifacts " } });
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expectSlugAvailable();
    vi.useRealTimers();
    fireEvent.click(screen.getByRole("button", { name: "作成" }));
    if (result === "success") await waitFor(() => expect(push).toHaveBeenCalledWith("/orgs/research/c/research"));
    else expect(await screen.findByText(result === "http" ? "作成に失敗しました" : "ネットワークエラー")).toBeInTheDocument();
    const request = vi.mocked(apiFetch).mock.calls.find(([url]) => url === "/api/collections");
    expect(JSON.parse(String(request?.[1]?.body))).toMatchObject({ owner_type: "org", org_slug: "research", name: "Research", description: "Artifacts" });
    expect(screen.getByRole("button", { name: "作成" })).toBeEnabled();
  });

  it.each(["http", "network"])("keeps creation disabled when slug lookup fails: %s", async (failure) => {
    vi.useFakeTimers();
    vi.mocked(apiFetch).mockImplementation(async () => {
      if (failure === "network") throw new Error("offline");
      return new Response("unavailable", { status: 503 });
    });
    render(<NewCollectionPage />);
    fireEvent.change(screen.getByLabelText("name"), { target: { value: "Research" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(screen.getByRole("button", { name: "作成" })).toBeDisabled();
    expect(push).not.toHaveBeenCalled();
  });

  it("does not overwrite a manually edited slug when renaming a collection", () => {
    render(<NewCollectionPage />);
    fireEvent.change(screen.getByLabelText("name"), { target: { value: "Research" } });
    fireEvent.change(screen.getByLabelText("slug"), { target: { value: "custom" } });
    fireEvent.change(screen.getByLabelText("name"), { target: { value: "Renamed" } });
    expect(screen.getByLabelText("slug")).toHaveValue("custom");
  });

  it.each([
    ["", "", "name is required"],
    ["Paper", "ab", "slug は3文字以上必要です"],
    ["Paper", "valid", "slug の確認完了を待ってください"],
    ["Paper", "bad--slug", "slug を修正してください"],
  ])("validates direct submissions (name=%s, slug=%s)", async (name, slug, message) => {
    const { container } = render(<NewCollectionPage />);
    fireEvent.change(screen.getByLabelText("name"), { target: { value: name } });
    fireEvent.change(screen.getByLabelText("slug"), { target: { value: slug } });
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("resets organization ownership and persists the selected visibility", async () => {
    vi.useFakeTimers();
    vi.mocked(apiFetch).mockImplementation(async (_url, init) => new Response(JSON.stringify(init?.method === "POST" ? { collection: { slug: "research" } } : { collections: [] })));
    render(<NewCollectionPage />);
    fireEvent.click(screen.getByLabelText(/^org$/));
    fireEvent.change(screen.getByLabelText("name"), { target: { value: "Research" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    expect(screen.getByRole("button", { name: "作成" })).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/^user$/));
    fireEvent.change(screen.getByLabelText("visibility"), { target: { value: "public" } });
    await act(async () => { await vi.advanceTimersByTimeAsync(400); });
    vi.useRealTimers();
    fireEvent.click(screen.getByRole("button", { name: "作成" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/users/user-1/c/research"));
    const body = vi.mocked(apiFetch).mock.calls.find(([, init]) => init?.method === "POST")?.[1]?.body;
    expect(JSON.parse(String(body))).toMatchObject({ owner_type: "user", visibility: "public" });
  });

});
