import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OrgCollectionPageClient from "../org-collection-page-client";
import { apiFetch } from "@/lib/api";

let authState: any;

vi.mock("@/components/auth-provider", () => ({
  useAuth: () => authState,
}));

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("OrgCollectionPageClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState = { user: { id: "user-1" } };
  });

  it("reorders papers for admins", async () => {
    const state = {
      collections: [
        {
          id: "col-1",
          slug: "featured",
          name: "Featured",
          description: "Featured papers",
          visibility: "public",
        },
      ],
      papers: [
        {
          id: "paper-1",
          title: "First paper",
          abstract: null,
          visibility: "public",
          sortOrder: 0,
        },
        {
          id: "paper-2",
          title: "Second paper",
          abstract: null,
          visibility: "public",
          sortOrder: 1,
        },
      ],
      members: [{ userId: "user-1", role: "admin" }],
    };

    vi.mocked(apiFetch).mockImplementation(async (url, init) => {
      const method = (init?.method ?? "GET").toUpperCase();

      if (url === "/api/orgs/lab/collections") {
        return new Response(
          JSON.stringify({ collections: state.collections }),
          {
            status: 200,
          },
        );
      }
      if (url === "/api/collections/col-1/papers" && method === "GET") {
        return new Response(JSON.stringify({ papers: state.papers }), {
          status: 200,
        });
      }
      if (url === "/api/orgs/lab/members") {
        return new Response(JSON.stringify({ members: state.members }), {
          status: 200,
        });
      }
      if (url === "/api/collections/col-1/papers" && method === "PATCH") {
        const body = JSON.parse(String(init?.body ?? "{}"));
        expect(body.paper_ids).toEqual(["paper-2", "paper-1"]);
        return new Response("{}", { status: 200 });
      }

      throw new Error(`Unexpected request: ${String(url)}`);
    });

    render(<OrgCollectionPageClient slug="lab" collectionSlug="featured" />);

    await waitFor(() => {
      expect(screen.getByText("Featured")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "📡 Feed" })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole("button", { name: "下に移動" })[0]);

    await waitFor(() => {
      const links = screen.getAllByRole("link").filter((link) => {
        const href = link.getAttribute("href") ?? "";
        return href.startsWith("/papers/");
      });
      expect(links[0]).toHaveTextContent("Second paper");
      expect(links[1]).toHaveTextContent("First paper");
    });
  });
  afterEach(() => cleanup());

  it.each(["http", "network", "missing"])("reports inaccessible collections: %s", async (failure) => {
    vi.mocked(apiFetch).mockImplementation(async () => {
      if (failure === "network") throw new Error("offline");
      return new Response(JSON.stringify({}), { status: failure === "http" ? 403 : 200 });
    });
    render(<OrgCollectionPageClient slug="lab" collectionSlug="featured" />);
    expect(await screen.findByText(failure === "network" ? "取得に失敗しました" : "コレクションが見つかりません")).toBeInTheDocument();
  });

  it.each(["admin", "owner", "member", "guest"])("shows reorder controls only to authorized administrators: %s", async (role) => {
    if (role === "guest") authState = { user: null };
    vi.mocked(apiFetch).mockImplementation(async (url) => new Response(JSON.stringify(
      String(url).endsWith("/collections") ? { collections: [{ id: "col", slug: "featured", name: "Featured", description: null, visibility: "public" }] }
      : String(url).endsWith("/members") ? { members: [{ userId: "user-1", role }] }
      : { papers: [{ id: "p", title: "Paper", abstract: "Summary", visibility: "public", sortOrder: 0 }] },
    )));
    render(<OrgCollectionPageClient slug="lab" collectionSlug="featured" />);
    await screen.findByText("Paper");
    expect(screen.getByText("Summary")).toBeInTheDocument();
    if (role === "admin" || role === "owner") {
      fireEvent.click(screen.getByRole("button", { name: "上に移動" }));
      fireEvent.click(screen.getByRole("button", { name: "下に移動" }));
      expect(vi.mocked(apiFetch).mock.calls.every(([, init]) => !init?.method)).toBe(true);
    } else expect(screen.queryByRole("button", { name: "上に移動" })).not.toBeInTheDocument();
  });

  it.each(["http", "network"])("reports failed reordering without accepting the change: %s", async (failure) => {
    vi.mocked(apiFetch).mockImplementation(async (url, init) => {
      if (init?.method === "PATCH") {
        if (failure === "network") throw new Error("offline");
        return new Response(null, { status: 500 });
      }
      return new Response(JSON.stringify(String(url).endsWith("/collections") ? { collections: [{ id: "col", slug: "featured", name: "Featured" }] }
        : String(url).endsWith("/members") ? { members: [{ userId: "user-1", role: "admin" }] }
        : { papers: [{ id: "one", title: "First", sortOrder: 0 }, { id: "two", title: "Second", sortOrder: 1 }] }));
    });
    render(<OrgCollectionPageClient slug="lab" collectionSlug="featured" />);
    await screen.findByText("Second");
    fireEvent.click(screen.getAllByRole("button", { name: "下に移動" })[0]);
    expect(await screen.findByText("並べ替えに失敗しました")).toBeInTheDocument();
    expect(apiFetch).toHaveBeenCalledWith("/api/collections/col/papers", expect.objectContaining({ body: JSON.stringify({ paper_ids: ["two", "one"] }) }));
  });

  it("shows an empty collection when papers and membership are unavailable", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url) => String(url).endsWith("/collections")
      ? new Response(JSON.stringify({ collections: [{ id: "col", slug: "featured", name: "Featured" }] }))
      : new Response(null, { status: 403 }));
    render(<OrgCollectionPageClient slug="lab" collectionSlug="featured" />);
    expect(await screen.findByText("成果物がありません")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "上に移動" })).not.toBeInTheDocument();
  });

});
