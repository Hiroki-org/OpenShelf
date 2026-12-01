import { test } from "vitest";
import { buildBadgeSvg, estimateTextWidth } from "../badge";

test("badge benchmark", async ({ bench }) => {
    await bench("buildBadgeSvg", () => {
        buildBadgeSvg("📄 OpenShelf", "Balance Boundary Explorer (2026)", "4c1");
    }).run();

    await bench("estimateTextWidth", () => {
        estimateTextWidth("Balance Boundary Explorer (2026) 📄 OpenShelf 👍");
    }).run();
});
