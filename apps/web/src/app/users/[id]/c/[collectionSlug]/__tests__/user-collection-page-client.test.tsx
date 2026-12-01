import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UserCollectionPageClient from "../user-collection-page-client";
import { apiFetch } from "@/lib/api";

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

describe("UserCollectionPageClient", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders FeedButton on user collection pages", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url) => {
      if (url === "/api/users/user-1/collections") {
        return new Response(
          JSON.stringify({
            collections: [
              {
                id: "col-1",
                slug: "featured",
                name: "Featured",
                description: "Featured papers",
                visibility: "public",
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (url === "/api/collections/col-1/papers") {
        return new Response(JSON.stringify({ papers: [] }), { status: 200 });
      }
      throw new Error(`Unexpected request: ${String(url)}`);
    });

    render(<UserCollectionPageClient id="user-1" collectionSlug="featured" />);

    await waitFor(() => {
      expect(screen.getByText("Featured")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "📡 Feed" })).toBeInTheDocument();
  });
  it.each(["http", "network", "missing"])("reports unavailable user collections: %s", async (failure) => {
    vi.mocked(apiFetch).mockImplementation(async () => {
      if (failure === "network") throw new Error("offline");
      return new Response(JSON.stringify({}), { status: failure === "http" ? 403 : 200 });
    });
    render(<UserCollectionPageClient id="user-1" collectionSlug="featured" />);
    expect(await screen.findByText(failure === "network" ? "取得に失敗しました" : "コレクションが見つかりません")).toBeInTheDocument();
  });

  it("sorts papers by explicit order and displays their descriptions", async () => {
    vi.mocked(apiFetch).mockImplementation(async (url) => new Response(JSON.stringify(String(url).endsWith("/collections")
      ? { collections: [{ id: "col", slug: "featured", name: "Featured", description: null }] }
      : { papers: [{ id: "two", title: "Second", abstract: null, sortOrder: 2 }, { id: "one", title: "First", abstract: "Summary", sortOrder: 1 }] })));
    render(<UserCollectionPageClient id="user-1" collectionSlug="featured" />);
    await screen.findByText("First");
    const links = screen.getAllByRole("link").filter(link => link.getAttribute("href")?.startsWith("/papers/"));
    expect(links.map(link => link.textContent)).toEqual(["First", "Second"]);
    expect(screen.getByText("Summary")).toBeInTheDocument();
  });

});
