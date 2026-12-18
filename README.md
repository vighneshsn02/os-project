# Banker's Algorithm Simulator

An interactive Next.js + TypeScript web application for simulating **Dijkstra's Banker's Algorithm** for Operating System deadlock avoidance.

## Features

- **Live Safety Check**: Automatically computes the `Need` matrix (`Max - Allocation`), total system resources, and determines whether the current state is **Safe** or **Unsafe**.
- **Interactive Matrices**: Edit `Available`, `Allocation`, and `Max` values inline, add/remove processes (`P0`–`P9`) and resource types, or randomize states.
- **Resource-Request ("What-If") Simulator**: Test dynamic resource requests against `Need`, `Available`, and provisional safety—and optionally commit granted requests to the live state.
- **Step-by-Step Execution Trace**: Play, pause, step forward/backward, or click any step to inspect how the `Work` vector and `Finish` array evolve across rounds.
- **Built-in Presets**: Includes the classic 5×3 Silberschatz safe state, an unsafe request trap, a deadlock-risk state, and a 4-resource tight-margin scenario.

## Local Development

```bash
npm install
npm run dev
```

Run unit tests and production build:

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
