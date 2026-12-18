"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FastForward,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  BankersConfig,
  PRESET_SCENARIOS,
  PresetScenario,
  ResourceRequestResult,
  runSafetyCheck,
  simulateResourceRequest,
} from "@/lib/bankers";

function cloneConfig(cfg: BankersConfig): BankersConfig {
  return {
    resourceNames: [...cfg.resourceNames],
    available: [...cfg.available],
    processes: cfg.processes.map((p) => ({
      id: p.id,
      allocation: [...p.allocation],
      max: [...p.max],
    })),
  };
}

export default function BankersSimulator() {
  const [activePresetId, setActivePresetId] = useState<string>(PRESET_SCENARIOS[0].id);
  const [config, setConfig] = useState<BankersConfig>(() =>
    cloneConfig(PRESET_SCENARIOS[0].config)
  );

  // Resource Request state
  const [reqProcessIdx, setReqProcessIdx] = useState<number>(
    PRESET_SCENARIOS[0].suggestedRequest?.processIndex ?? 0
  );
  const [reqVector, setReqVector] = useState<number[]>(
    PRESET_SCENARIOS[0].suggestedRequest?.request ??
      Array(PRESET_SCENARIOS[0].config.resourceNames.length).fill(0)
  );
  const [requestResult, setRequestResult] = useState<ResourceRequestResult | null>(null);

  // Step-by-step playback state
  const [activeStepIdx, setActiveStepIdx] = useState<number>(-1); // -1 = show final overview
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playSpeedMs, setPlaySpeedMs] = useState<number>(900);

  const safetyResult = useMemo(() => runSafetyCheck(config), [config]);

  const activePreset = useMemo(
    () => PRESET_SCENARIOS.find((p) => p.id === activePresetId),
    [activePresetId]
  );

  // Playback timer
  useEffect(() => {
    if (!isPlaying || safetyResult.steps.length === 0) return;

    const timer = setInterval(() => {
      setActiveStepIdx((prev) => {
        if (prev < 0) return 0;
        if (prev >= safetyResult.steps.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, playSpeedMs);

    return () => clearInterval(timer);
  }, [isPlaying, playSpeedMs, safetyResult.steps.length]);

  const currentStep =
    activeStepIdx >= 0 && activeStepIdx < safetyResult.steps.length
      ? safetyResult.steps[activeStepIdx]
      : null;

  const displayedWork = currentStep
    ? currentStep.workAfter
    : safetyResult.steps.length > 0
      ? safetyResult.finalWork
      : config.available;

  const displayedFinish = currentStep
    ? currentStep.finishSnapshot
    : config.processes.map((p) => safetyResult.safeSequence.includes(p.id));

  function loadPreset(preset: PresetScenario) {
    setActivePresetId(preset.id);
    setConfig(cloneConfig(preset.config));
    setRequestResult(null);
    setIsPlaying(false);
    setActiveStepIdx(-1);

    if (preset.suggestedRequest) {
      setReqProcessIdx(preset.suggestedRequest.processIndex);
      setReqVector([...preset.suggestedRequest.request]);
    } else {
      setReqProcessIdx(0);
      setReqVector(Array(preset.config.resourceNames.length).fill(0));
    }
  }

  function handleRandomize() {
    const m = config.resourceNames.length;
    const n = config.processes.length;
    const newProcesses = config.processes.map((p, i) => {
      const allocation: number[] = [];
      const max: number[] = [];
      for (let j = 0; j < m; j++) {
        const allocVal = Math.floor(Math.random() * 4);
        const extraNeed = Math.floor(Math.random() * 5);
        allocation.push(allocVal);
        max.push(allocVal + extraNeed);
      }
      return { id: `P${i}`, allocation, max };
    });

    const available = Array.from({ length: m }, () => Math.floor(Math.random() * 4) + 1);
    setActivePresetId("custom");
    setConfig({
      resourceNames: [...config.resourceNames],
      available,
      processes: newProcesses,
    });
    setRequestResult(null);
    setIsPlaying(false);
    setActiveStepIdx(-1);
    if (reqProcessIdx >= n) setReqProcessIdx(0);
  }

  function updateAvailable(resIdx: number, raw: string) {
    const val = raw === "" ? 0 : Math.max(0, parseInt(raw, 10) || 0);
    setActivePresetId("custom");
    setRequestResult(null);
    setActiveStepIdx(-1);
    setIsPlaying(false);
    setConfig((prev) => {
      const nextAvail = [...prev.available];
      nextAvail[resIdx] = val;
      return { ...prev, available: nextAvail };
    });
  }

  function updateMatrixCell(
    procIdx: number,
    resIdx: number,
    field: "allocation" | "max",
    raw: string
  ) {
    const val = raw === "" ? 0 : Math.max(0, parseInt(raw, 10) || 0);
    setActivePresetId("custom");
    setRequestResult(null);
    setActiveStepIdx(-1);
    setIsPlaying(false);
    setConfig((prev) => ({
      ...prev,
      processes: prev.processes.map((p, i) => {
        if (i !== procIdx) return p;
        const nextArr = [...p[field]];
        nextArr[resIdx] = val;
        return { ...p, [field]: nextArr };
      }),
    }));
  }

  function addProcess() {
    if (config.processes.length >= 10) return;
    const m = config.resourceNames.length;
    const nextIdx = config.processes.length;
    setActivePresetId("custom");
    setRequestResult(null);
    setActiveStepIdx(-1);
    setIsPlaying(false);
    setConfig((prev) => ({
      ...prev,
      processes: [
        ...prev.processes,
        {
          id: `P${nextIdx}`,
          allocation: Array(m).fill(0),
          max: Array(m).fill(1),
        },
      ],
    }));
  }

  function removeProcess(procIdx: number) {
    if (config.processes.length <= 1) return;
    setActivePresetId("custom");
    setRequestResult(null);
    setActiveStepIdx(-1);
    setIsPlaying(false);
    setConfig((prev) => {
      const filtered = prev.processes
        .filter((_, i) => i !== procIdx)
        .map((p, idx) => ({ ...p, id: `P${idx}` }));
      return { ...prev, processes: filtered };
    });
    if (reqProcessIdx >= config.processes.length - 1) {
      setReqProcessIdx(Math.max(0, config.processes.length - 2));
    }
  }

  function addResource() {
    if (config.resourceNames.length >= 6) return;
    const nextLetter = String.fromCharCode(65 + config.resourceNames.length);
    setActivePresetId("custom");
    setRequestResult(null);
    setActiveStepIdx(-1);
    setIsPlaying(false);
    setConfig((prev) => ({
      resourceNames: [...prev.resourceNames, nextLetter],
      available: [...prev.available, 2],
      processes: prev.processes.map((p) => ({
        ...p,
        allocation: [...p.allocation, 0],
        max: [...p.max, 1],
      })),
    }));
    setReqVector((prev) => [...prev, 0]);
  }

  function removeResource() {
    if (config.resourceNames.length <= 1) return;
    setActivePresetId("custom");
    setRequestResult(null);
    setActiveStepIdx(-1);
    setIsPlaying(false);
    setConfig((prev) => ({
      resourceNames: prev.resourceNames.slice(0, -1),
      available: prev.available.slice(0, -1),
      processes: prev.processes.map((p) => ({
        ...p,
        allocation: p.allocation.slice(0, -1),
        max: p.max.slice(0, -1),
      })),
    }));
    setReqVector((prev) => prev.slice(0, -1));
  }

  function handleSimulateRequest() {
    const res = simulateResourceRequest(config, reqProcessIdx, reqVector);
    setRequestResult(res);
  }

  function handleApplyGrantedRequest() {
    if (!requestResult?.granted || !requestResult.hypotheticalConfig) return;
    setConfig(cloneConfig(requestResult.hypotheticalConfig));
    setRequestResult(null);
    setReqVector(Array(config.resourceNames.length).fill(0));
    setActiveStepIdx(-1);
    setIsPlaying(false);
  }

  function startPlayback() {
    if (safetyResult.steps.length === 0) return;
    if (activeStepIdx < 0 || activeStepIdx >= safetyResult.steps.length - 1) {
      setActiveStepIdx(0);
    }
    setIsPlaying(true);
  }

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100">
      {/* Subtle Top Gradient Accent */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-indigo-500/10 via-cyan-500/5 to-transparent" />

      <div className="relative mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-slate-800/80 pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-400 shadow-lg shadow-indigo-500/10">
              <Cpu className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Banker&apos;s Algorithm Simulator
              </h1>
              <p className="mt-0.5 text-sm text-slate-400">
                Interactive OS Deadlock Avoidance — Safety Check &amp; Resource-Request Visualizer
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRandomize}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              <Shuffle className="h-3.5 w-3.5 text-cyan-400" />
              Randomize
            </button>
            <button
              type="button"
              onClick={() => loadPreset(PRESET_SCENARIOS[0])}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
              Reset Classic
            </button>
          </div>
        </header>

        {/* Preset Scenarios Bar */}
        <section className="mt-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Preset Scenarios
            </span>
            {activePreset && (
              <span className="hidden text-xs text-slate-400 sm:inline">
                {activePreset.description}
              </span>
            )}
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {PRESET_SCENARIOS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => loadPreset(preset)}
                  className={`group flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? "border-indigo-500/60 bg-indigo-500/10 shadow-sm shadow-indigo-500/10"
                      : "border-slate-800/90 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-100 group-hover:text-white">
                      {preset.name}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                        preset.badge === "Safe"
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          : preset.badge === "Unsafe"
                            ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                            : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      }`}
                    >
                      {preset.badge}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-400">{preset.description}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Status Summary Banner */}
        <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Safety Verdict Card */}
          <div
            className={`lg:col-span-7 flex flex-col justify-between rounded-2xl border p-4 sm:p-5 ${
              !safetyResult.valid
                ? "border-amber-500/40 bg-amber-500/10"
                : safetyResult.isSafe
                  ? "border-emerald-500/35 bg-emerald-500/[0.07]"
                  : "border-rose-500/35 bg-rose-500/[0.07]"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {!safetyResult.valid ? (
                  <AlertTriangle className="h-6 w-6 text-amber-400" />
                ) : safetyResult.isSafe ? (
                  <ShieldCheck className="h-6 w-6 text-emerald-400" />
                ) : (
                  <ShieldAlert className="h-6 w-6 text-rose-400" />
                )}
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    System Safety Status
                  </div>
                  <div className="text-lg font-bold tracking-tight text-white">
                    {!safetyResult.valid
                      ? "Invalid Configuration"
                      : safetyResult.isSafe
                        ? "SAFE STATE — Deadlock Avoided"
                        : "UNSAFE STATE — Deadlock Possible"}
                  </div>
                </div>
              </div>

              {safetyResult.valid && (
                <div className="rounded-lg border border-slate-700/70 bg-slate-950/60 px-3 py-1.5 text-xs text-slate-300">
                  {safetyResult.safeSequence.length}/{config.processes.length} processes can finish
                </div>
              )}
            </div>

            {safetyResult.valid ? (
              <div className="mt-4">
                <div className="text-xs font-medium text-slate-400">
                  {safetyResult.isSafe ? "Safe Execution Sequence:" : "Partial Sequence Before Stall:"}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {safetyResult.safeSequence.length === 0 ? (
                    <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-300">
                      No process can execute with current Available resources
                    </span>
                  ) : (
                    safetyResult.safeSequence.map((pid, idx) => {
                      const isCurrentTarget = currentStep?.canExecute && currentStep.processId === pid;
                      return (
                        <React.Fragment key={pid}>
                          <span
                            className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                              isCurrentTarget
                                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200 ring-2 ring-cyan-400/30"
                                : "border-emerald-500/30 bg-emerald-500/15 text-emerald-200"
                            }`}
                          >
                            {pid}
                          </span>
                          {idx < safetyResult.safeSequence.length - 1 && (
                            <ArrowRight className="h-3.5 w-3.5 text-slate-500" />
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                  {!safetyResult.isSafe && safetyResult.unfinishedProcesses.length > 0 && (
                    <span className="ml-2 rounded-lg border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 font-mono text-xs text-rose-300">
                      Stalled: {safetyResult.unfinishedProcesses.join(", ")}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-3 text-xs text-amber-200">
                {safetyResult.issues[0]?.message}
              </div>
            )}
          </div>

          {/* Available & Total Vectors Card */}
          <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Available Resources
                </div>
                <p className="text-xs text-slate-500">Edit initial free instances per resource</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={removeResource}
                  disabled={config.resourceNames.length <= 1}
                  className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-700 disabled:opacity-40"
                  title="Remove last resource type"
                >
                  − Res
                </button>
                <button
                  type="button"
                  onClick={addResource}
                  disabled={config.resourceNames.length >= 6}
                  className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-xs text-slate-300 transition hover:bg-slate-700 disabled:opacity-40"
                  title="Add resource type"
                >
                  + Res
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {config.resourceNames.map((name, j) => (
                <div
                  key={name}
                  className="flex flex-col items-center rounded-xl border border-slate-800 bg-slate-950/70 p-2"
                >
                  <span className="text-[11px] font-semibold text-indigo-300">{name}</span>
                  <input
                    type="number"
                    min={0}
                    aria-label={`Available ${name}`}
                    value={config.available[j] ?? 0}
                    onChange={(e) => updateAvailable(j, e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-700/80 bg-slate-900 py-1 text-center font-mono text-sm font-semibold text-white focus:border-indigo-400 focus:outline-none"
                  />
                  <span className="mt-1 text-[10px] font-mono text-slate-500">
                    Total: {safetyResult.totalResources[j] ?? 0}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Main Workspace: Matrices + Resource Request */}
        <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Matrices Table */}
          <div className="xl:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Process Resource Matrices
                </h2>
                <p className="text-xs text-slate-400">
                  Edit <span className="text-slate-200">Allocation</span> and{" "}
                  <span className="text-slate-200">Max</span>;{" "}
                  <span className="text-cyan-300">Need = Max − Allocation</span> updates live.
                </p>
              </div>
              <button
                type="button"
                onClick={addProcess}
                disabled={config.processes.length >= 10}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/25 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Process
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3 font-semibold">Proc</th>
                    <th
                      colSpan={config.resourceNames.length}
                      className="border-l border-slate-800/80 px-3 py-2 text-center font-semibold text-indigo-300"
                    >
                      Allocation
                    </th>
                    <th
                      colSpan={config.resourceNames.length}
                      className="border-l border-slate-800/80 px-3 py-2 text-center font-semibold text-violet-300"
                    >
                      Max
                    </th>
                    <th
                      colSpan={config.resourceNames.length}
                      className="border-l border-slate-800/80 px-3 py-2 text-center font-semibold text-cyan-300"
                    >
                      Need
                    </th>
                    <th className="border-l border-slate-800/80 pl-2 py-2 text-right font-semibold">
                      State
                    </th>
                  </tr>
                  <tr className="border-b border-slate-800/80 text-[10px] text-slate-500">
                    <th className="py-1.5 pr-3">ID</th>
                    {["alloc", "max", "need"].map((group) =>
                      config.resourceNames.map((r, j) => (
                        <th
                          key={`${group}-${r}`}
                          className={`px-1.5 py-1.5 text-center font-mono ${
                            j === 0 ? "border-l border-slate-800/80" : ""
                          }`}
                        >
                          {r}
                        </th>
                      ))
                    )}
                    <th className="border-l border-slate-800/80 pl-2 py-1.5 text-right">Finish</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {config.processes.map((proc, i) => {
                    const isHighlighted = currentStep?.processIndex === i;
                    const isFinished = displayedFinish[i];
                    const needRow = safetyResult.needMatrix[i] ?? [];

                    return (
                      <tr
                        key={proc.id}
                        className={`transition ${
                          isHighlighted
                            ? currentStep?.canExecute
                              ? "bg-emerald-500/10"
                              : "bg-amber-500/10"
                            : "hover:bg-slate-800/30"
                        }`}
                      >
                        <td className="py-2 pr-3 font-mono text-xs font-semibold text-white">
                          <div className="flex items-center gap-1.5">
                            <span>{proc.id}</span>
                            {config.processes.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeProcess(i)}
                                className="rounded p-0.5 text-slate-600 transition hover:bg-slate-800 hover:text-rose-400"
                                title={`Remove ${proc.id}`}
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </td>

                        {/* Allocation inputs */}
                        {config.resourceNames.map((r, j) => {
                          const invalidCell = (proc.allocation[j] ?? 0) > (proc.max[j] ?? 0);
                          return (
                            <td
                              key={`alloc-${proc.id}-${r}`}
                              className={`px-1 py-1.5 text-center ${
                                j === 0 ? "border-l border-slate-800/80" : ""
                              }`}
                            >
                              <input
                                type="number"
                                min={0}
                                aria-label={`${proc.id} Allocation ${r}`}
                                value={proc.allocation[j] ?? 0}
                                onChange={(e) =>
                                  updateMatrixCell(i, j, "allocation", e.target.value)
                                }
                                className={`w-11 rounded-md border bg-slate-950/80 py-1 text-center font-mono text-xs text-slate-100 focus:outline-none ${
                                  invalidCell
                                    ? "border-rose-500 text-rose-300"
                                    : "border-slate-700/70 focus:border-indigo-400"
                                }`}
                              />
                            </td>
                          );
                        })}

                        {/* Max inputs */}
                        {config.resourceNames.map((r, j) => (
                          <td
                            key={`max-${proc.id}-${r}`}
                            className={`px-1 py-1.5 text-center ${
                              j === 0 ? "border-l border-slate-800/80" : ""
                            }`}
                          >
                            <input
                              type="number"
                              min={0}
                              aria-label={`${proc.id} Max ${r}`}
                              value={proc.max[j] ?? 0}
                              onChange={(e) => updateMatrixCell(i, j, "max", e.target.value)}
                              className="w-11 rounded-md border border-slate-700/70 bg-slate-950/80 py-1 text-center font-mono text-xs text-slate-100 focus:border-violet-400 focus:outline-none"
                            />
                          </td>
                        ))}

                        {/* Computed Need */}
                        {config.resourceNames.map((r, j) => {
                          const nVal = needRow[j] ?? 0;
                          return (
                            <td
                              key={`need-${proc.id}-${r}`}
                              className={`px-1.5 py-1.5 text-center font-mono text-xs ${
                                j === 0 ? "border-l border-slate-800/80" : ""
                              } ${
                                nVal < 0
                                  ? "font-bold text-rose-400"
                                  : "text-cyan-300/90"
                              }`}
                            >
                              {nVal}
                            </td>
                          );
                        })}

                        {/* Finish state */}
                        <td className="border-l border-slate-800/80 pl-2 py-1.5 text-right">
                          {isFinished ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" />
                              Done
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                              Wait
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Resource-Request Simulator */}
          <div className="xl:col-span-4 flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-white">
                  Resource-Request Test
                </h2>
                <Sparkles className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Test whether granting a dynamic resource request keeps the system safe.
              </p>

              {activePreset?.suggestedRequest && (
                <button
                  type="button"
                  onClick={() => {
                    setReqProcessIdx(activePreset.suggestedRequest!.processIndex);
                    setReqVector([...activePreset.suggestedRequest!.request]);
                    const res = simulateResourceRequest(
                      config,
                      activePreset.suggestedRequest!.processIndex,
                      activePreset.suggestedRequest!.request
                    );
                    setRequestResult(res);
                  }}
                  className="mt-3 w-full rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-left text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/20"
                >
                  Try suggested: <span className="font-mono">{activePreset.suggestedRequest.label}</span>
                </button>
              )}

              <div className="mt-4 space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Requesting Process
                  </label>
                  <select
                    value={reqProcessIdx}
                    onChange={(e) => {
                      setReqProcessIdx(Number(e.target.value));
                      setRequestResult(null);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-medium text-white focus:border-indigo-400 focus:outline-none"
                  >
                    {config.processes.map((p, idx) => (
                      <option key={p.id} value={idx}>
                        {p.id} (Need: [{(safetyResult.needMatrix[idx] ?? []).join(", ")}])
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300">
                    Request Vector
                  </label>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {config.resourceNames.map((name, j) => (
                      <div
                        key={`req-${name}`}
                        className="flex flex-col items-center rounded-lg border border-slate-800 bg-slate-950/70 p-1.5"
                      >
                        <span className="text-[10px] font-semibold text-slate-400">{name}</span>
                        <input
                          type="number"
                          min={0}
                          aria-label={`Request ${name}`}
                          value={reqVector[j] ?? 0}
                          onChange={(e) => {
                            const val =
                              e.target.value === ""
                                ? 0
                                : Math.max(0, parseInt(e.target.value, 10) || 0);
                            setReqVector((prev) => {
                              const next = [...prev];
                              next[j] = val;
                              return next;
                            });
                            setRequestResult(null);
                          }}
                          className="mt-1 w-full rounded border border-slate-700 bg-slate-900 py-1 text-center font-mono text-xs text-white focus:border-indigo-400 focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSimulateRequest}
                  disabled={!safetyResult.valid}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:opacity-40"
                >
                  Simulate Resource Request
                </button>
              </div>

              {/* Request Result Box */}
              {requestResult && (
                <div
                  className={`mt-4 rounded-xl border p-3.5 text-xs ${
                    requestResult.granted
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-100"
                      : "border-rose-500/40 bg-rose-500/10 text-rose-100"
                  }`}
                >
                  <div className="flex items-center gap-2 font-semibold">
                    {requestResult.granted ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
                    )}
                    <span>
                      {requestResult.granted ? "Request Granted" : "Request Denied / Rolled Back"}
                    </span>
                  </div>
                  <p className="mt-1.5 leading-relaxed opacity-90">{requestResult.message}</p>

                  {requestResult.hypotheticalConfig && (
                    <div className="mt-2.5 rounded-lg bg-slate-950/60 p-2 font-mono text-[11px] text-slate-300">
                      Provisional Available: [{requestResult.hypotheticalConfig.available.join(", ")}]
                    </div>
                  )}

                  {requestResult.granted && (
                    <button
                      type="button"
                      onClick={handleApplyGrantedRequest}
                      className="mt-3 w-full rounded-lg border border-emerald-400/40 bg-emerald-500/20 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/30"
                    >
                      Apply Allocation to Live State
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Step-by-Step Safety Algorithm Trace */}
        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          <div className="flex flex-col gap-4 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-white">
                Step-by-Step Safety Algorithm Trace
              </h2>
              <p className="text-xs text-slate-400">
                Inspect how the <span className="font-mono text-cyan-300">Work</span> vector evolves
                as eligible processes complete and release their allocated resources.
              </p>
            </div>

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-lg border border-slate-700/80 bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setActiveStepIdx((prev) => (prev <= 0 ? 0 : prev - 1));
                  }}
                  disabled={safetyResult.steps.length === 0}
                  className="rounded p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  title="Previous step"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                {isPlaying ? (
                  <button
                    type="button"
                    onClick={() => setIsPlaying(false)}
                    className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                    title="Pause"
                  >
                    <Pause className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startPlayback}
                    disabled={safetyResult.steps.length === 0}
                    className="rounded bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
                    title="Play trace"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setActiveStepIdx((prev) =>
                      prev < 0
                        ? 0
                        : Math.min(safetyResult.steps.length - 1, prev + 1)
                    );
                  }}
                  disabled={safetyResult.steps.length === 0}
                  className="rounded p-1.5 text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                  title="Next step"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setActiveStepIdx(-1);
                  }}
                  className="ml-1 rounded px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
                  title="Show final summary state"
                >
                  Final
                </button>
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1 text-[11px] text-slate-300">
                <FastForward className="h-3 w-3 text-slate-400" />
                <select
                  value={playSpeedMs}
                  onChange={(e) => setPlaySpeedMs(Number(e.target.value))}
                  aria-label="Playback speed"
                  className="bg-transparent text-xs focus:outline-none"
                >
                  <option value={1400} className="bg-slate-900">0.5x</option>
                  <option value={900} className="bg-slate-900">1x</option>
                  <option value={450} className="bg-slate-900">2x</option>
                </select>
              </div>
            </div>
          </div>

          {/* Live Work Vector Strip */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-slate-950/70 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {currentStep ? `Step ${currentStep.stepIndex + 1} Work:` : "Final Work:"}
              </span>
              <div className="flex items-center gap-1.5">
                {config.resourceNames.map((name, j) => (
                  <span
                    key={`work-${name}`}
                    className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-cyan-200"
                  >
                    {name}: {displayedWork[j] ?? 0}
                  </span>
                ))}
              </div>
            </div>
            <div className="text-xs text-slate-400">
              {currentStep
                ? `Evaluating ${currentStep.processId} (Round ${currentStep.round})`
                : `Showing final state (${safetyResult.steps.length} checks total)`}
            </div>
          </div>

          {/* Trace Steps List */}
          {safetyResult.steps.length === 0 ? (
            <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/40 p-6 text-center text-xs text-slate-400">
              Fix the matrix validation errors above to generate the execution trace.
            </div>
          ) : (
            <div className="mt-4 max-h-80 space-y-2 overflow-y-auto pr-1">
              {safetyResult.steps.map((step, idx) => {
                const isSelected = activeStepIdx === idx;
                return (
                  <button
                    key={step.stepIndex}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setActiveStepIdx(idx);
                    }}
                    className={`flex w-full flex-col gap-1.5 rounded-xl border p-3 text-left transition sm:flex-row sm:items-center sm:justify-between ${
                      isSelected
                        ? "border-indigo-500/70 bg-indigo-500/15 ring-1 ring-indigo-500/30"
                        : step.canExecute
                          ? "border-slate-800/90 bg-slate-950/50 hover:border-slate-700"
                          : "border-slate-800/60 bg-slate-950/30 opacity-80 hover:opacity-100"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                        #{step.stepIndex + 1}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-white">
                            {step.processId}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              step.canExecute
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-amber-500/15 text-amber-300"
                            }`}
                          >
                            {step.canExecute ? "Executed" : "Waiting"}
                          </span>
                          <span className="text-[11px] text-slate-500">Round {step.round}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-300">{step.reason}</p>
                      </div>
                    </div>

                    <div className="shrink-0 font-mono text-[11px] text-slate-400 sm:text-right">
                      <div>Work: [{step.workBefore.join(", ")}] → [{step.workAfter.join(", ")}]</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
