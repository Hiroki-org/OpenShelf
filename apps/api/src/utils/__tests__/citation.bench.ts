import { test } from "vitest";
import { buildCitation } from "../citation";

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

    await bench("buildCitation bibtex", () => {
        buildCitation(paperBase, authors, "bibtex", frontendUrl);
    }).run();

    await bench("buildCitation biblatex", () => {
        buildCitation(paperBase, authors, "biblatex", frontendUrl);
    }).run();

    await bench("buildCitation apa", () => {
        buildCitation(paperBase, authors, "apa", frontendUrl);
    }).run();

    await bench("buildCitation ieee", () => {
        buildCitation(paperBase, authors, "ieee", frontendUrl);
    }).run();

    await bench("buildCitation mla", () => {
        buildCitation(paperBase, authors, "mla", frontendUrl);
    }).run();

    await bench("buildCitation plain", () => {
        buildCitation(paperBase, authors, "plain", frontendUrl);
    }).run();
});
