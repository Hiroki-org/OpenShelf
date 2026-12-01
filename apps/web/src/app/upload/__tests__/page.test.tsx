import {
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UploadPage from "../page";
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

describe("UploadPage", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    authState = { user: { id: "user-1", name: "Alice" }, loading: false };
    push.mockReset();
  });

  it("redirects guests to the home page", async () => {
    authState = { user: null, loading: false };

    render(<UploadPage />);

    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/");
    });
  });

  it("validates that at least one file is attached", async () => {
    render(<UploadPage />);

    fireEvent.change(screen.getByLabelText(/タイトル/i), {
      target: { value: "My paper" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "成果物をアップロードする" }),
    );

    expect(
      await screen.findByText("ファイルを1つ以上添付してください"),
    ).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("submits metadata and attached files", async () => {
    vi.mocked(apiFetch).mockResolvedValue(
      new Response(JSON.stringify({ paper: { id: "paper-1" } }), {
        status: 200,
      }),
    );

    render(<UploadPage />);

    fireEvent.change(screen.getByLabelText(/タイトル/i), {
      target: { value: "  My paper  " },
    });
    expect(
      screen.getByText(`${"  My paper  ".length}/300`),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/概要/i), {
      target: { value: "Abstract" },
    });
    expect(screen.getByText(`${"Abstract".length}/5000`)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/発表年/i), {
      target: { value: "2025" },
    });
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: /公開ページに閲覧数を表示する/i,
      }),
    );
    fireEvent.change(screen.getByLabelText(/タグ（カンマ区切り）/i), {
      target: { value: "AI，LLM、CV" },
    });

    const input = screen.getByLabelText("アップロードファイル");
    fireEvent.change(input, {
      target: {
        files: [
          new File(["%PDF-1.7"], "paper.pdf", { type: "application/pdf" }),
        ],
      },
    });

    fireEvent.click(
      screen.getByRole("button", { name: "成果物をアップロードする" }),
    );

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        "/api/papers",
        expect.objectContaining({ method: "POST" }),
      );
    });

    const postCall = vi
      .mocked(apiFetch)
      .mock.calls.find(
        ([url, init]) => url === "/api/papers" && init?.method === "POST",
      );
    expect(postCall).toBeDefined();

    const body = postCall?.[1]?.body;
    expect(body).toBeInstanceOf(FormData);
    const formData = body as FormData;
    const metadata = JSON.parse(String(formData.get("metadata")));

    expect(metadata).toEqual({
      title: "My paper",
      abstract: "Abstract",
      visibility: "private",
      showViewCount: true,
      venue: null,
      venueType: null,
      year: 2025,
      category: null,
      tags: ["AI", "LLM", "CV"],
    });
    expect(formData.get("file_types_0")).toBe("paper");
    expect(formData.get("files_0")).toBeInstanceOf(File);
    await waitFor(() => {
      expect(push).toHaveBeenCalledWith("/papers/paper-1");
    });
  });

  it("highlights title and abstract counters near their limits", () => {
    render(<UploadPage />);

    const titleCounter = screen.getByText("0/300");
    const abstractCounter = screen.getByText("0/5000");
    expect(titleCounter).toHaveClass("text-gray-500");
    expect(abstractCounter).toHaveClass("text-gray-500");

    fireEvent.change(screen.getByLabelText(/タイトル/i), {
      target: { value: "T".repeat(269) },
    });
    fireEvent.change(screen.getByLabelText(/概要/i), {
      target: { value: "A".repeat(4499) },
    });

    expect(screen.getByText("269/300")).toHaveClass("text-gray-500");
    expect(screen.getByText("4499/5000")).toHaveClass("text-gray-500");

    fireEvent.change(screen.getByLabelText(/タイトル/i), {
      target: { value: "T".repeat(270) },
    });
    fireEvent.change(screen.getByLabelText(/概要/i), {
      target: { value: "A".repeat(4500) },
    });

    expect(screen.getByText("270/300")).toHaveClass("text-red-500");
    expect(screen.getByText("4500/5000")).toHaveClass("text-red-500");
  });

  it("handles drag and drop events for file upload", async () => {
    render(<UploadPage />);

    // initially normal text
    expect(
      screen.getByText("ファイルを複数選択（またはドラッグ＆ドロップ）"),
    ).toBeInTheDocument();

    const dropzone = screen.getByRole("button", {
      description: /添付ファイル/i,
    });

    // simulate drag enter
    fireEvent.dragEnter(dropzone, {
      dataTransfer: {
        types: ["Files"],
      },
    });
    expect(screen.getByText("ドロップして追加")).toBeInTheDocument();

    // moving across children should not clear the active drag state
    const child = dropzone.querySelector("span");
    const internalDragLeave = createEvent.dragLeave(dropzone);
    Object.defineProperty(internalDragLeave, "relatedTarget", {
      value: child,
    });
    fireEvent(dropzone, internalDragLeave);
    expect(screen.getByText("ドロップして追加")).toBeInTheDocument();

    // simulate drag leave outside
    fireEvent.dragLeave(dropzone);
    expect(
      screen.getByText("ファイルを複数選択（またはドラッグ＆ドロップ）"),
    ).toBeInTheDocument();

    // simulate drag enter again
    fireEvent.dragEnter(dropzone, {
      dataTransfer: {
        types: ["Files"],
      },
    });
    expect(screen.getByText("ドロップして追加")).toBeInTheDocument();

    // simulate drop
    const file = new File(["dummy content"], "test.pdf", {
      type: "application/pdf",
    });
    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [file],
      },
    });

    // text should reset to normal
    expect(
      screen.getByText("ファイルを複数選択（またはドラッグ＆ドロップ）"),
    ).toBeInTheDocument();

    // file should be added
    expect(await screen.findByText("test.pdf")).toBeInTheDocument();
  });

  it("exposes accessible upload controls and a reduced-motion-safe spinner", async () => {
    vi.mocked(apiFetch).mockImplementation(() => new Promise(() => {}));
    render(<UploadPage />);

    const dropzone = screen.getByRole("button", {
      description: /添付ファイル/i,
    });
    expect(dropzone).toHaveClass("focus-visible:ring-2");
    expect(screen.getByText("+")).toHaveAttribute("aria-hidden", "true");

    fireEvent.change(screen.getByLabelText(/タイトル/i), {
      target: { value: "Accessible upload" },
    });
    fireEvent.change(screen.getByLabelText("アップロードファイル"), {
      target: {
        files: [
          new File(["%PDF-1.7"], "paper.pdf", {
            type: "application/pdf",
          }),
        ],
      },
    });

    const removeButton = await screen.findByRole("button", {
      name: "paper.pdf を削除",
    });
    expect(removeButton).toHaveClass("focus-visible:ring-2");
    expect(removeButton.firstElementChild).toHaveAttribute("aria-hidden", "true");

    fireEvent.click(
      screen.getByRole("button", { name: "成果物をアップロードする" }),
    );

    const spinner = await waitFor(() => {
      const element = document.querySelector(".motion-safe\\:animate-spin");
      expect(element).not.toBeNull();
      return element;
    });
    expect(spinner).toHaveAttribute("aria-hidden", "true");
  });

  it("does not show drop feedback for non-file drags", () => {
    render(<UploadPage />);

    const dropzone = screen.getByRole("button", {
      description: /添付ファイル/i,
    });

    fireEvent.dragEnter(dropzone, {
      dataTransfer: {
        types: ["text/plain"],
      },
    });

    expect(
      screen.getByText("ファイルを複数選択（またはドラッグ＆ドロップ）"),
    ).toBeInTheDocument();
    expect(screen.queryByText("ドロップして追加")).not.toBeInTheDocument();
  });

  it("filters unsupported files dropped into the upload area", async () => {
    render(<UploadPage />);

    const dropzone = screen.getByRole("button", {
      description: /添付ファイル/i,
    });

    const validFile = new File(["%PDF-1.7"], "paper.pdf", {
      type: "application/pdf",
    });
    const invalidFile = new File(["doc"], "notes.docx", {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [validFile, invalidFile],
      },
    });

    expect(
      await screen.findByText("対応していないファイル形式は除外しました"),
    ).toBeInTheDocument();
    expect(screen.getByText("paper.pdf")).toBeInTheDocument();
    expect(screen.queryByText("notes.docx")).not.toBeInTheDocument();
  });

  it("rejects files with unsupported MIME types", async () => {
    render(<UploadPage />);

    const dropzone = screen.getByRole("button", {
      description: /添付ファイル/i,
    });

    const disguisedFile = new File(["MZ"], "evil.pdf", {
      type: "application/x-msdownload",
    });

    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [disguisedFile],
      },
    });

    expect(
      await screen.findByText("対応していないファイル形式です"),
    ).toBeInTheDocument();
    expect(screen.queryByText("evil.pdf")).not.toBeInTheDocument();
  });

  it("accepts supported extensions when the browser omits MIME type", async () => {
    render(<UploadPage />);

    const dropzone = screen.getByRole("button", {
      description: /添付ファイル/i,
    });

    const fileWithoutType = new File(["slides"], "slides.pptx");

    fireEvent.drop(dropzone, {
      dataTransfer: {
        files: [fileWithoutType],
      },
    });

    expect(await screen.findByText("slides.pptx")).toBeInTheDocument();
  });
  it.each(["http", "http-message", "network"])("keeps form and files available after %s upload failure", async (failure) => {
    vi.mocked(apiFetch).mockImplementation(async () => {
      if (failure === "network") throw new Error("offline");
      return new Response(JSON.stringify(failure === "http-message" ? { error: "Quota exceeded" } : {}), { status: 500 });
    });
    render(<UploadPage />);
    fireEvent.change(screen.getByLabelText(/タイトル/i), { target: { value: "Paper" } });
    fireEvent.change(screen.getByLabelText("アップロードファイル"), { target: { files: [new File(["pdf"], "paper.pdf", { type: "application/pdf" })] } });
    fireEvent.change(screen.getByRole("combobox", { name: "ファイル種別" }), { target: { value: "slides" } });
    fireEvent.click(screen.getByRole("button", { name: "成果物をアップロードする" }));
    expect(await screen.findByText(failure === "network" ? "ネットワークエラーが発生しました" : failure === "http-message" ? "Quota exceeded" : "アップロードに失敗しました")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "成果物をアップロードする" })).toBeEnabled();
    const body = vi.mocked(apiFetch).mock.calls[0][1]?.body as FormData;
    expect(body.get("file_types_0")).toBe("slides");
    expect(screen.getByText("paper.pdf")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "paper.pdf を削除" }));
    expect(screen.queryByText("paper.pdf")).not.toBeInTheDocument();
  });

  it("rejects whitespace-only titles even on direct form submission", async () => {
    const { container } = render(<UploadPage />);
    fireEvent.change(screen.getByLabelText(/タイトル/i), { target: { value: "   " } });
    fireEvent.submit(container.querySelector("form")!);
    expect(await screen.findByText("タイトルは必須です")).toBeInTheDocument();
    expect(apiFetch).not.toHaveBeenCalled();
  });

});
