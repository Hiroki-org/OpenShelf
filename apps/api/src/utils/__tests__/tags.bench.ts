import { test } from "vitest";
import { parseStoredTags } from "../tags";

test("tags benchmark", async ({ bench }) => {
    await bench("parseStoredTags with valid JSON array", () => {
        parseStoredTags('["tag1", "tag2", "tag3"]');
    }).run();

    await bench("parseStoredTags with empty string", () => {
        parseStoredTags("");
    }).run();

    await bench("parseStoredTags with null", () => {
        parseStoredTags(null);
    }).run();

    await bench("parseStoredTags with invalid JSON", () => {
        parseStoredTags('["tag1", "tag2", "tag3"');
    }).run();
});
