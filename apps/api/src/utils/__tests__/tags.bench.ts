import { test } from "vitest";
import { parseStoredTags } from "../tags";
import { benchmarkOptions } from "./bench-utils";

test("tags benchmark", async ({ bench }) => {
    await bench("parseStoredTags with valid JSON array", () => {
        parseStoredTags('["tag1", "tag2", "tag3"]');
    }, benchmarkOptions).run();

    await bench("parseStoredTags with empty string", () => {
        parseStoredTags("");
    }, benchmarkOptions).run();

    await bench("parseStoredTags with null", () => {
        parseStoredTags(null);
    }, benchmarkOptions).run();

    await bench("parseStoredTags with invalid JSON", () => {
        parseStoredTags('["tag1", "tag2", "tag3"');
    }, benchmarkOptions).run();
});
