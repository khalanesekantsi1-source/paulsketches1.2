import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assetVersion } from "./asset-version";
import { asset } from "./asset";

describe("assetVersion", () => {
  let folder: string;
  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "assets-"));
    mkdirSync(join(folder, "people"));
    writeFileSync(join(folder, "horse.glb"), "horse");
    writeFileSync(join(folder, "people", "walker.glb"), "walker");
  });
  afterEach(() => rmSync(folder, { recursive: true }));

  it("stays the same while the files do", () => {
    expect(assetVersion(folder)).toBe(assetVersion(folder));
    expect(assetVersion(folder)).toMatch(/^[0-9a-f]{10}$/);
  });

  it("changes when a file in a folder inside changes", () => {
    const before = assetVersion(folder);
    writeFileSync(join(folder, "people", "walker.glb"), "somebody else");
    expect(assetVersion(folder)).not.toBe(before);
  });

  it("changes when a file is renamed", () => {
    const before = assetVersion(folder);
    renameSync(join(folder, "horse.glb"), join(folder, "pony.glb"));
    expect(assetVersion(folder)).not.toBe(before);
  });
});

describe("asset", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("carries the version, so a changed file has a new address", () => {
    vi.stubEnv("GALLERY_VERSION", "abc123");
    expect(asset("people/walker-1.glb")).toBe("/gallery/people/walker-1.glb?v=abc123");
  });

  it("has no version in development, where files change under the same address", () => {
    vi.stubEnv("GALLERY_VERSION", "");
    expect(asset("horse.glb")).toBe("/gallery/horse.glb");
  });
});
