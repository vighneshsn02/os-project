import { describe, expect, it } from "vitest";
import {
  PRESET_SCENARIOS,
  runSafetyCheck,
  simulateResourceRequest,
  validateConfig,
} from "./bankers";

describe("Banker's Algorithm engine", () => {
  it("finds the classic Silberschatz safe sequence", () => {
    const classic = PRESET_SCENARIOS[0].config;
    const result = runSafetyCheck(classic);

    expect(result.valid).toBe(true);
    expect(result.isSafe).toBe(true);
    expect(result.safeSequence).toEqual(["P1", "P3", "P4", "P0", "P2"]);
    expect(result.needMatrix).toEqual([
      [7, 4, 3],
      [1, 2, 2],
      [6, 0, 0],
      [0, 1, 1],
      [4, 3, 1],
    ]);
    expect(result.totalResources).toEqual([10, 5, 7]);
    expect(result.finalWork).toEqual([10, 5, 7]);
  });

  it("grants a safe resource request and updates hypothetical state", () => {
    const classic = PRESET_SCENARIOS[0].config;
    const res = simulateResourceRequest(classic, 1, [1, 0, 2]);

    expect(res.granted).toBe(true);
    expect(res.phase).toBe("SAFE");
    expect(res.hypotheticalConfig?.available).toEqual([2, 3, 0]);
    expect(res.safetyResult?.safeSequence).toEqual(["P1", "P3", "P4", "P0", "P2"]);
  });

  it("denies a resource request that leads to an unsafe state", () => {
    const scenario = PRESET_SCENARIOS[1].config;
    const res = simulateResourceRequest(scenario, 0, [0, 2, 0]);

    expect(res.granted).toBe(false);
    expect(res.phase).toBe("UNSAFE");
    expect(res.safetyResult?.isSafe).toBe(false);
  });

  it("rejects a request exceeding Need or Available", () => {
    const classic = PRESET_SCENARIOS[0].config;

    const exceedsNeed = simulateResourceRequest(classic, 1, [2, 0, 0]);
    expect(exceedsNeed.granted).toBe(false);
    expect(exceedsNeed.phase).toBe("EXCEEDS_NEED");

    const exceedsAvail = simulateResourceRequest(classic, 0, [4, 0, 0]);
    expect(exceedsAvail.granted).toBe(false);
    expect(exceedsAvail.phase).toBe("EXCEEDS_AVAILABLE");
  });

  it("detects an unsafe state with unfinished processes", () => {
    const unsafe = PRESET_SCENARIOS[2].config;
    const result = runSafetyCheck(unsafe);

    expect(result.valid).toBe(true);
    expect(result.isSafe).toBe(false);
    expect(result.unfinishedProcesses.length).toBeGreaterThan(0);
  });

  it("validates allocation <= max", () => {
    const invalid = {
      resourceNames: ["A"],
      available: [1],
      processes: [{ id: "P0", allocation: [3], max: [2] }],
    };
    const issues = validateConfig(invalid);
    expect(issues.length).toBe(1);
    expect(runSafetyCheck(invalid).valid).toBe(false);
  });
});
