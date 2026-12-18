export interface ProcessRow {
  id: string;
  allocation: number[];
  max: number[];
}

export interface BankersConfig {
  resourceNames: string[];
  available: number[];
  processes: ProcessRow[];
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export interface SafetyStep {
  stepIndex: number;
  round: number;
  processIndex: number;
  processId: string;
  workBefore: number[];
  need: number[];
  allocation: number[];
  canExecute: boolean;
  workAfter: number[];
  finishSnapshot: boolean[];
  safeSequenceSnapshot: string[];
  reason: string;
}

export interface SafetyResult {
  valid: boolean;
  issues: ValidationIssue[];
  isSafe: boolean;
  safeSequence: string[];
  needMatrix: number[][];
  totalResources: number[];
  steps: SafetyStep[];
  finalWork: number[];
  unfinishedProcesses: string[];
}

export type RequestPhase =
  | "INVALID_STATE"
  | "INVALID_REQUEST"
  | "EXCEEDS_NEED"
  | "EXCEEDS_AVAILABLE"
  | "SAFE"
  | "UNSAFE";

export interface ResourceRequestResult {
  granted: boolean;
  phase: RequestPhase;
  processId: string;
  request: number[];
  message: string;
  needForProcess: number[];
  availableBefore: number[];
  hypotheticalConfig?: BankersConfig;
  safetyResult?: SafetyResult;
}

export interface PresetScenario {
  id: string;
  name: string;
  description: string;
  badge: "Safe" | "Unsafe" | "Request Demo";
  config: BankersConfig;
  suggestedRequest?: {
    processIndex: number;
    request: number[];
    label: string;
  };
}

export function computeNeedMatrix(config: BankersConfig): number[][] {
  return config.processes.map((proc) =>
    proc.max.map((maxVal, j) => maxVal - (proc.allocation[j] ?? 0))
  );
}

export function computeTotalResources(config: BankersConfig): number[] {
  const m = config.resourceNames.length;
  const totals = Array<number>(m).fill(0);
  for (let j = 0; j < m; j++) {
    let sum = config.available[j] ?? 0;
    for (const proc of config.processes) {
      sum += proc.allocation[j] ?? 0;
    }
    totals[j] = sum;
  }
  return totals;
}

export function validateConfig(config: BankersConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const m = config.resourceNames.length;
  const n = config.processes.length;

  if (m === 0) {
    issues.push({ field: "resources", message: "At least one resource type is required." });
  }
  if (n === 0) {
    issues.push({ field: "processes", message: "At least one process is required." });
  }

  for (let j = 0; j < m; j++) {
    const val = config.available[j];
    if (!Number.isInteger(val) || val < 0) {
      issues.push({
        field: `available.${j}`,
        message: `Available[${config.resourceNames[j]}] must be a non-negative integer.`,
      });
    }
  }

  config.processes.forEach((proc, i) => {
    for (let j = 0; j < m; j++) {
      const alloc = proc.allocation[j];
      const maxVal = proc.max[j];
      const rName = config.resourceNames[j];

      if (!Number.isInteger(alloc) || alloc < 0) {
        issues.push({
          field: `allocation.${i}.${j}`,
          message: `${proc.id} Allocation[${rName}] must be a non-negative integer.`,
        });
      }
      if (!Number.isInteger(maxVal) || maxVal < 0) {
        issues.push({
          field: `max.${i}.${j}`,
          message: `${proc.id} Max[${rName}] must be a non-negative integer.`,
        });
      }
      if (Number.isInteger(alloc) && Number.isInteger(maxVal) && alloc > maxVal) {
        issues.push({
          field: `allocation.${i}.${j}`,
          message: `${proc.id} Allocation[${rName}] (${alloc}) cannot exceed Max[${rName}] (${maxVal}).`,
        });
      }
    }
  });

  return issues;
}

function formatVec(vec: number[]): string {
  return `[${vec.join(", ")}]`;
}

export function runSafetyCheck(config: BankersConfig): SafetyResult {
  const issues = validateConfig(config);
  const needMatrix = computeNeedMatrix(config);
  const totalResources = computeTotalResources(config);

  if (issues.length > 0) {
    return {
      valid: false,
      issues,
      isSafe: false,
      safeSequence: [],
      needMatrix,
      totalResources,
      steps: [],
      finalWork: [...config.available],
      unfinishedProcesses: config.processes.map((p) => p.id),
    };
  }

  const n = config.processes.length;
  const m = config.resourceNames.length;
  const work = [...config.available];
  const finish = Array<boolean>(n).fill(false);
  const safeSequence: string[] = [];
  const steps: SafetyStep[] = [];

  let round = 1;
  let stepIndex = 0;
  let progressMade = true;

  while (safeSequence.length < n && progressMade) {
    progressMade = false;

    for (let i = 0; i < n; i++) {
      if (finish[i]) continue;

      const need = needMatrix[i];
      const alloc = config.processes[i].allocation;
      const workBefore = [...work];

      const blockingIndices: number[] = [];
      for (let j = 0; j < m; j++) {
        if (need[j] > work[j]) {
          blockingIndices.push(j);
        }
      }

      const canExecute = blockingIndices.length === 0;

      if (canExecute) {
        for (let j = 0; j < m; j++) {
          work[j] += alloc[j];
        }
        finish[i] = true;
        safeSequence.push(config.processes[i].id);
        progressMade = true;

        steps.push({
          stepIndex: stepIndex++,
          round,
          processIndex: i,
          processId: config.processes[i].id,
          workBefore,
          need: [...need],
          allocation: [...alloc],
          canExecute: true,
          workAfter: [...work],
          finishSnapshot: [...finish],
          safeSequenceSnapshot: [...safeSequence],
          reason: `Need ${formatVec(need)} ≤ Work ${formatVec(workBefore)} → ${config.processes[i].id} executes and releases ${formatVec(alloc)}; Work becomes ${formatVec(work)}.`,
        });
      } else {
        const blockers = blockingIndices
          .map((j) => `${config.resourceNames[j]}: ${need[j]} > ${workBefore[j]}`)
          .join(", ");

        steps.push({
          stepIndex: stepIndex++,
          round,
          processIndex: i,
          processId: config.processes[i].id,
          workBefore,
          need: [...need],
          allocation: [...alloc],
          canExecute: false,
          workAfter: [...workBefore],
          finishSnapshot: [...finish],
          safeSequenceSnapshot: [...safeSequence],
          reason: `Need ${formatVec(need)} > Work ${formatVec(workBefore)} (${blockers}) → ${config.processes[i].id} must wait.`,
        });
      }
    }

    round++;
  }

  const unfinishedProcesses = config.processes
    .filter((_, i) => !finish[i])
    .map((p) => p.id);

  return {
    valid: true,
    issues: [],
    isSafe: unfinishedProcesses.length === 0,
    safeSequence,
    needMatrix,
    totalResources,
    steps,
    finalWork: [...work],
    unfinishedProcesses,
  };
}

export function simulateResourceRequest(
  config: BankersConfig,
  processIndex: number,
  request: number[]
): ResourceRequestResult {
  const issues = validateConfig(config);
  const proc = config.processes[processIndex];
  if (!proc || issues.length > 0) {
    return {
      granted: false,
      phase: "INVALID_STATE",
      processId: proc?.id ?? "Unknown",
      request,
      message: "Fix configuration validation errors before simulating a resource request.",
      needForProcess: [],
      availableBefore: [...config.available],
    };
  }

  const m = config.resourceNames.length;
  for (let j = 0; j < m; j++) {
    if (!Number.isInteger(request[j]) || request[j] < 0) {
      return {
        granted: false,
        phase: "INVALID_REQUEST",
        processId: proc.id,
        request,
        message: `Request[${config.resourceNames[j]}] must be a non-negative integer.`,
        needForProcess: proc.max.map((maxVal, idx) => maxVal - proc.allocation[idx]),
        availableBefore: [...config.available],
      };
    }
  }

  const need = proc.max.map((maxVal, j) => maxVal - proc.allocation[j]);

  // Step 1: Request <= Need
  for (let j = 0; j < m; j++) {
    if (request[j] > need[j]) {
      return {
        granted: false,
        phase: "EXCEEDS_NEED",
        processId: proc.id,
        request,
        needForProcess: need,
        availableBefore: [...config.available],
        message: `Error: ${proc.id} requested ${formatVec(request)}, which exceeds its remaining Need ${formatVec(need)} (${config.resourceNames[j]}: ${request[j]} > ${need[j]}).`,
      };
    }
  }

  // Step 2: Request <= Available
  for (let j = 0; j < m; j++) {
    if (request[j] > config.available[j]) {
      return {
        granted: false,
        phase: "EXCEEDS_AVAILABLE",
        processId: proc.id,
        request,
        needForProcess: need,
        availableBefore: [...config.available],
        message: `${proc.id} must wait: Request ${formatVec(request)} exceeds currently Available ${formatVec(config.available)} (${config.resourceNames[j]}: ${request[j]} > ${config.available[j]}).`,
      };
    }
  }

  // Step 3: Pretend to allocate and run Safety Check
  const hypotheticalConfig: BankersConfig = {
    resourceNames: [...config.resourceNames],
    available: config.available.map((avail, j) => avail - request[j]),
    processes: config.processes.map((p, i) =>
      i === processIndex
        ? {
            id: p.id,
            allocation: p.allocation.map((alloc, j) => alloc + request[j]),
            max: [...p.max],
          }
        : {
            id: p.id,
            allocation: [...p.allocation],
            max: [...p.max],
          }
    ),
  };

  const safetyResult = runSafetyCheck(hypotheticalConfig);

  if (safetyResult.isSafe) {
    return {
      granted: true,
      phase: "SAFE",
      processId: proc.id,
      request,
      needForProcess: need,
      availableBefore: [...config.available],
      hypotheticalConfig,
      safetyResult,
      message: `Request GRANTED! Provisional state is SAFE with sequence ⟨${safetyResult.safeSequence.join(" → ")}⟩.`,
    };
  }

  return {
    granted: false,
    phase: "UNSAFE",
    processId: proc.id,
    request,
    needForProcess: need,
    availableBefore: [...config.available],
    hypotheticalConfig,
    safetyResult,
    message: `Request DENIED (rolled back): Granting ${formatVec(request)} to ${proc.id} leaves the system in an UNSAFE state (${safetyResult.unfinishedProcesses.join(", ")} cannot finish).`,
  };
}

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: "classic-safe",
    name: "Classic 5×3 Safe State",
    description: "Standard textbook example (Silberschatz) with 5 processes and 3 resource types (A, B, C).",
    badge: "Safe",
    config: {
      resourceNames: ["A", "B", "C"],
      available: [3, 3, 2],
      processes: [
        { id: "P0", allocation: [0, 1, 0], max: [7, 5, 3] },
        { id: "P1", allocation: [2, 0, 0], max: [3, 2, 2] },
        { id: "P2", allocation: [3, 0, 2], max: [9, 0, 2] },
        { id: "P3", allocation: [2, 1, 1], max: [2, 2, 2] },
        { id: "P4", allocation: [0, 0, 2], max: [4, 3, 3] },
      ],
    },
    suggestedRequest: {
      processIndex: 1,
      request: [1, 0, 2],
      label: "P1 requests [1, 0, 2] (Safe)",
    },
  },
  {
    id: "unsafe-request",
    name: "Unsafe Request Trap",
    description: "Same base state, but P0 requests [0, 2, 0] — available resources exist, yet granting leads to an unsafe state.",
    badge: "Request Demo",
    config: {
      resourceNames: ["A", "B", "C"],
      available: [2, 3, 0],
      processes: [
        { id: "P0", allocation: [0, 1, 0], max: [7, 5, 3] },
        { id: "P1", allocation: [3, 0, 2], max: [3, 2, 2] },
        { id: "P2", allocation: [3, 0, 2], max: [9, 0, 2] },
        { id: "P3", allocation: [2, 1, 1], max: [2, 2, 2] },
        { id: "P4", allocation: [0, 0, 2], max: [4, 3, 3] },
      ],
    },
    suggestedRequest: {
      processIndex: 0,
      request: [0, 2, 0],
      label: "P0 requests [0, 2, 0] (Unsafe!)",
    },
  },
  {
    id: "deadlock-unsafe",
    name: "Unsafe / Deadlock Risk",
    description: "Insufficient available resources cause P1, P2, and P3 to stall with no safe completion sequence.",
    badge: "Unsafe",
    config: {
      resourceNames: ["A", "B", "C"],
      available: [1, 0, 0],
      processes: [
        { id: "P0", allocation: [1, 1, 0], max: [2, 1, 0] },
        { id: "P1", allocation: [2, 0, 1], max: [5, 2, 2] },
        { id: "P2", allocation: [1, 2, 1], max: [4, 3, 3] },
        { id: "P3", allocation: [0, 1, 2], max: [3, 3, 3] },
      ],
    },
  },
  {
    id: "four-resources",
    name: "4-Resource Tight Margin",
    description: "5 processes competing across 4 resource types (CPU, MEM, IO, NET) with a tight safe path.",
    badge: "Safe",
    config: {
      resourceNames: ["CPU", "MEM", "IO", "NET"],
      available: [1, 5, 2, 0],
      processes: [
        { id: "P0", allocation: [0, 0, 1, 2], max: [0, 0, 1, 2] },
        { id: "P1", allocation: [1, 0, 0, 0], max: [1, 7, 5, 0] },
        { id: "P2", allocation: [1, 3, 5, 4], max: [2, 3, 5, 6] },
        { id: "P3", allocation: [0, 6, 3, 2], max: [0, 6, 5, 2] },
        { id: "P4", allocation: [0, 0, 1, 4], max: [0, 6, 5, 6] },
      ],
    },
    suggestedRequest: {
      processIndex: 1,
      request: [0, 4, 2, 0],
      label: "P1 requests [0, 4, 2, 0] (Safe)",
    },
  },
];
