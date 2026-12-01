import { test } from "vitest";
import { isAllowedOrigin } from "../origin";
import { benchmarkOptions } from "./bench-utils";

test("origin benchmark", async ({ bench }) => {
    const allowedOrigins = [
        "https://openshelf.example",
        "https://*.openshelf.example",
        "http://localhost:3000",
    ];

    await bench("isAllowedOrigin exact match", benchmarkOptions, () => {
        isAllowedOrigin("https://openshelf.example", "https://openshelf.example", allowedOrigins);
    }).run();

    await bench("isAllowedOrigin wildcard match", benchmarkOptions, () => {
        isAllowedOrigin("https://app.openshelf.example", "https://openshelf.example", allowedOrigins);
    }).run();
});
