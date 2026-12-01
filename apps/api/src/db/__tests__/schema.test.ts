import { getTableConfig } from "drizzle-orm/sqlite-core";
import { describe, expect, it, vi } from "vitest";
import {
  VALID_CATEGORIES,
  VALID_VENUE_TYPES,
  coauthorInvites,
  collectionPapers,
  collections,
  enableForeignKeys,
  orgMembers,
  orgs,
  paperAuthors,
  paperFiles,
  paperOrgs,
  paperStatsDaily,
  paperStatsDedup,
  paperStatsTotal,
  paperViews,
  papers,
  touchUpdatedAt,
  users,
} from "../schema";

describe("db schema", () => {
  it("exports expected enums", () => {
    expect(VALID_VENUE_TYPES).toEqual(["conference", "journal", "workshop", "other"]);
    expect(VALID_CATEGORIES).toEqual([
      "thesis_bachelor",
      "thesis_master",
      "report",
      "presentation",
      "other",
    ]);
  });

  it("exports all core table definitions", () => {
    expect(users).toBeDefined();
    expect(papers).toBeDefined();
    expect(paperViews).toBeDefined();
    expect(paperStatsDaily).toBeDefined();
    expect(paperStatsTotal).toBeDefined();
    expect(paperStatsDedup).toBeDefined();
    expect(paperFiles).toBeDefined();
    expect(paperAuthors).toBeDefined();
    expect(orgs).toBeDefined();
    expect(orgMembers).toBeDefined();
    expect(paperOrgs).toBeDefined();
    expect(collections).toBeDefined();
    expect(collectionPapers).toBeDefined();
    expect(coauthorInvites).toBeDefined();
  });

  it("touchUpdatedAt returns an updatedAt expression", () => {
    const result = touchUpdatedAt();
    expect(result).toHaveProperty("updatedAt");
  });

  it("enableForeignKeys executes PRAGMA query", async () => {
    type DbArg = Parameters<typeof enableForeignKeys>[0];
    const run = vi.fn().mockResolvedValue(undefined);
    const db = { run } as unknown as DbArg;
    await enableForeignKeys(db);
    expect(run).toHaveBeenCalledTimes(1);
  });
  it.each([
    [paperFiles, "paper_id"], [paperAuthors, "paper_id"],
    [paperViews, "paper_id"], [paperStatsDaily, "paper_id"],
    [paperStatsTotal, "paper_id"], [paperStatsDedup, "paper_id"],
    [collectionPapers, "paper_id"], [paperOrgs, "paper_id"],
  ] as const)("removes dependent records when their paper is deleted (%s)", (table, column) => {
    const foreignKey = getTableConfig(table).foreignKeys.find(fk => fk.reference().columns.some(c => c.name === column));
    expect(foreignKey?.onDelete).toBe("cascade");
    expect(foreignKey?.reference().foreignColumns[0]).toBe(papers.id);
  });

  it("keeps invite history but clears a deleted invitee", () => {
    const config = getTableConfig(coauthorInvites);
    const invitee = config.foreignKeys.find(fk => fk.reference().columns[0].name === "invitee_id");
    expect(invitee?.onDelete).toBe("set null");
    expect(invitee?.reference().foreignColumns[0]).toBe(users.id);
    expect(config.indexes.filter(index => index.config.unique).map(index => index.config.name)).toEqual(expect.arrayContaining([
      "coauthor_invites_token_idx", "coauthor_invites_paper_invitee_idx", "coauthor_invites_paper_email_idx",
    ]));
  });

  it("scopes collection slugs to their owner", () => {
    const index = getTableConfig(collections).indexes.find(index => index.config.name === "collections_owner_slug_idx");
    expect(index?.config.unique).toBe(true);
    expect(index?.config.columns.map(column => "name" in column ? column.name : null)).toEqual(["owner_type", "owner_id", "slug"]);
  });

  it.each([
    [paperAuthors, ["paper_id", "user_id"]],
    [orgMembers, ["org_id", "user_id"]],
    [paperOrgs, ["paper_id", "org_id"]],
    [collectionPapers, ["collection_id", "paper_id"]],
  ] as const)("prevents duplicate membership records (%s)", (table, columns) => {
    expect(getTableConfig(table).primaryKeys[0].columns.map(column => column.name)).toEqual(columns);
  });

});
