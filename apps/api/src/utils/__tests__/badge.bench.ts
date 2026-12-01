import { test } from "vitest";
import { buildBadgeSvg, estimateTextWidth } from "../badge";
import { benchmarkOptions } from "./bench-utils";

test("badge benchmark", async ({ bench }) => {
    await bench("buildBadgeSvg", benchmarkOptions, () => {
        buildBadgeSvg("📄 OpenShelf", "Balance Boundary Explorer (2026)", "4c1");
    }).run();

    await bench("estimateTextWidth", benchmarkOptions, () => {
        estimateTextWidth("Balance Boundary Explorer (2026) 📄 OpenShelf 👍");
    }).run();
});
