# Banker's Algorithm Simulator

An interactive Next.js + TypeScript web application for simulating **Dijkstra's Banker's Algorithm** for Operating System deadlock avoidance.

![Banker's Algorithm Simulator UI](public/images/preview.jpg)

## Features

- **Preset Scenarios**: Switch between built-in scenarios including **Classic 5×3 Safe State** (Silberschatz), **Unsafe Request Trap**, **Unsafe / Deadlock Risk**, and **4-Resource Tight Margin** (`CPU`, `MEM`, `IO`, `NET`).
- **System Safety Status**: Live **Safe / Unsafe** verdict showing how many processes can finish and the resulting **Safe Execution Sequence** (e.g., `P1 → P3 → P4 → P0 → P2`).
- **Editable Resource Matrices**: Modify `Available`, `Allocation`, and `Max` values inline while `Need = Max − Allocation` and `Total` system resources update automatically. Add or remove processes (`P0`–`P9`) and resource types (`1`–`6`), or randomize states.
- **Resource-Request ("What-If") Test**: Simulate dynamic resource requests against `Need`, `Available`, and provisional safety, with one-click application of granted requests to the live state.
- **Step-by-Step Safety Trace**: Play, pause, step forward/backward, adjust playback speed (`0.5x`, `1x`, `2x`), or click any step to inspect how `Work` and `Finish[]` evolve across rounds.

## Tech Stack

- **Framework**: Next.js 15 (App Router) & React 19
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **Testing**: Vitest

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Run Tests & Production Build

```bash
npm test
npm run build
```

## Deploy to Vercel

This project is a standard Next.js App Router application and deploys to Vercel with zero configuration:

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the repository in [Vercel](https://vercel.com/new).
3. Keep the default **Next.js** framework preset and click **Deploy**.

Or deploy directly via the Vercel CLI:

```bash
npx vercel
```
