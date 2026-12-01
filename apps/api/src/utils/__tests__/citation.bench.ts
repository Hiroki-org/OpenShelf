import { test } from "vitest";
import { buildCitation } from "../citation";
import { benchmarkOptions } from "./bench-utils";

test("citation benchmark", async ({ bench }) => {
    const paperBase = {
        id: "paper-1",
        title: "Balance Boundary Explorer",
        venue: "ASE",
        venueType: "conference" as const,
        year: 2026,
        category: "other" as const,
        doi: "10.1145/xxxxxxx.xxxxxxx",
        externalUrl: null,
    };

    const authors = [
        { name: "hiroki", displayName: "Hiroki Mukai" },
        { name: "kato", displayName: "Yusaku Kato" },
    ];

    const frontendUrl = "https://openshelf.example";

    await bench("buildCitation bibtex", benchmarkOptions, () => {
        buildCitation(paperBase, authors, "bibtex", frontendUrl);
    }).run();

    await bench("buildCitation biblatex", benchmarkOptions, () => {
        buildCitation(paperBase, authors, "biblatex", frontendUrl);
    }).run();

    await bench("buildCitation apa", benchmarkOptions, () => {
        buildCitation(paperBase, authors, "apa", frontendUrl);
    }).run();

    await bench("buildCitation ieee", benchmarkOptions, () => {
        buildCitation(paperBase, authors, "ieee", frontendUrl);
    }).run();

    await bench("buildCitation mla", benchmarkOptions, () => {
        buildCitation(paperBase, authors, "mla", frontendUrl);
    }).run();

    await bench("buildCitation plain", benchmarkOptions, () => {
        buildCitation(paperBase, authors, "plain", frontendUrl);
    }).run();
});
