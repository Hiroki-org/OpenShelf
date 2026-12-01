import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/og", () => ({
  ImageResponse: class MockImageResponse {
    headers: Headers;
    markup: unknown;
    init: unknown;

    constructor(
      markup: unknown,
      init?: { headers?: HeadersInit; width?: number; height?: number },
    ) {
      this.markup = markup;
      this.init = init;
      this.headers = new Headers(init?.headers);
    }
  },
}));

describe("OG route", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(global, "fetch").mockResolvedValue(
      new Response(new ArrayBuffer(8), { status: 200 }) as any,
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns an image response with cache headers", async () => {
    const { GET } = await import("../route");
    const response: any = await GET(
      new Request(
        "http://localhost/api/og?type=org&title=Research%20Lab&subtitle=Artifacts",
      ),
    );

    expect(response.headers.get("Cache-Control")).toBe(
      "public, max-age=0, s-maxage=86400",
    );
    expect(response.init).toEqual(
      expect.objectContaining({
        width: 1200,
        height: 630,
      }),
    );
  });
  it.each(["http", "network"])("renders with fallback fonts after a %s font failure", async (failure) => {
    if (failure === "http") vi.mocked(fetch).mockResolvedValue(new Response("unavailable", { status: 503 }));
    else vi.mocked(fetch).mockRejectedValue(new Error("offline"));
    const { GET } = await import("../route");
    const response: any = await GET(new Request("http://localhost/api/og?type=unknown"));
    expect(response.init.fonts).toBeUndefined();
    expect(JSON.stringify(response.markup)).toContain("OpenShelf");
    expect(JSON.stringify(response.markup)).toContain("Paper");
    expect(JSON.stringify(response.markup)).toContain("Research artifacts hosting and sharing");
  });

  it("truncates Unicode titles without splitting characters and normalizes whitespace", async () => {
    const { GET } = await import("../route");
    const title = "📚".repeat(85);
    const subtitle = "学".repeat(115);
    const params = new URLSearchParams({ type: "collection", title, subtitle });
    const response: any = await GET(new Request(`http://localhost/api/og?${params}`));
    const markup = JSON.stringify(response.markup);
    expect(markup).toContain("📚".repeat(79) + "…");
    expect(markup).toContain("学".repeat(109) + "…");
    expect(markup).toContain("Collection");
    expect(response.init.fonts).toHaveLength(1);
    const normalized: any = await GET(new Request("http://localhost/api/og?title=%20hello%20%20world%20"));
    expect(JSON.stringify(normalized.markup)).toContain("hello world");
  });

});
