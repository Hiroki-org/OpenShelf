import { test } from "vitest";
import { parseStoredTags } from "../tags";
import { benchmarkOptions } from "./bench-utils";

test("tags benchmark", async ({ bench }) => {
    await bench("parseStoredTags with valid JSON array", benchmarkOptions, () => {
        parseStoredTags('["tag1", "tag2", "tag3"]');
    }).run();

    await bench("parseStoredTags with empty string", benchmarkOptions, () => {
        parseStoredTags("");
    }).run();

    await bench("parseStoredTags with null", benchmarkOptions, () => {
        parseStoredTags(null);
    }).run();

    await bench("parseStoredTags with invalid JSON", benchmarkOptions, () => {
        parseStoredTags('["tag1", "tag2", "tag3"');
    }).run();
});
