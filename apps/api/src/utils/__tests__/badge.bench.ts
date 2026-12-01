import { test } from "vitest";
import { buildBadgeSvg, estimateTextWidth } from "../badge";
import { benchmarkOptions } from "./bench-utils";

test("badge benchmark", async ({ bench }) => {
    await bench("buildBadgeSvg", () => {
        buildBadgeSvg("📄 OpenShelf", "Balance Boundary Explorer (2026)", "4c1");
    }, benchmarkOptions).run();

    await bench("estimateTextWidth", () => {
        estimateTextWidth("Balance Boundary Explorer (2026) 📄 OpenShelf 👍");
    }, benchmarkOptions).run();
});
