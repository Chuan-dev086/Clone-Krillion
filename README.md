# Clone-Krillion

A deep-sea trivia game for Windows. Each run is a seven-question **Daily Dive**: name something that fits a category before the 25-second timer runs out, and descend deeper into the ocean with every answer.

Answers are matched against a seeded pool of known responses or judged on the fly by a local Ollama model. Rarer answers score more points, and every point is worth 10 meters of depth — up to 7,000 m across five ocean zones, from the Sunlight Zone down to the Hadal Trench.

## Features

- **Seven-question rounds** drawn at random from 21 seeded categories.
- **Local LLM judge**: answers not in the seed list are validated and tiered by Ollama (`qwen2.5:3b` by default).
- **Six rarity tiers**: Plankton, Too Clever, Schooler, Rare, Deep Cut, and One in a Krillion, plus Missed for blank, timed-out, or invalid answers.
- **Popularity-aware scoring**: repeated answers shift one tier toward Plankton at 5, 15, 40, 100, and 250 submissions.
- **Camera-follow dive animation**: bubbles, god rays, a moving depth ruler, a dropping answer capsule, and zone-change banners tied to your current depth (`prefers-reduced-motion` is respected).
- **End-of-dive summary** with per-question tiers and a one-click **Copy Spoiler-Free Result**.
- **One-click Windows launchers** for starting and stopping the stack.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript |
| Backend | .NET 10 (ASP.NET Core Minimal API), MongoDB.Driver |
| Database | MongoDB |
| AI judge | Ollama (`qwen2.5:3b`) |
| Scripts | PowerShell + Windows batch (`start.bat`, `stop.bat`) |

## Prerequisites

- **.NET SDK 10** (`dotnet --version`)
- **Node.js** with npm
- **MongoDB** listening on `localhost:27017` (database: `MyAppDb`)
- **Ollama** listening on `localhost:11434`, with the model pulled:
  ```powershell
  ollama pull qwen2.5:3b
  ```
- **Brave Browser** is optional; the launcher falls back to your default browser.
- Windows PowerShell with `Get-NetTCPConnection` (built into Windows 10/11) for `stop.bat`.

> If Ollama is unavailable, seeded answers still score normally; unknown answers are treated as `Missed`.

## Quick Start (Windows)

Install client dependencies once after cloning:

```powershell
cd client
npm install
```

Then, from the repo root, double-click **`start.bat`** (or run it from a terminal):

- Starts the backend on **port 5000** (`dotnet run` in `server/`) and the frontend on **port 5173** (`npm run dev` in `client/`) in minimized PowerShell windows, keeping logs and errors visible in the taskbar.
- Skips either service if its port is already responding.
- Waits up to 30 seconds for both `http://localhost:5000` and `http://localhost:5173` to answer.
- Opens **Brave** if installed, otherwise your default browser, at <http://localhost:5173>.

To shut everything down, double-click **`stop.bat`**. It stops whatever is listening on ports **5000** and **5173** and prints which services were stopped.

## Manual Dev Setup

Run the two services in separate terminals from the repo root.

**Backend** (http://localhost:5000):

```powershell
cd server
dotnet run
```

On startup, the server seeds the `prompts` collection in `MyAppDb` and creates the `answer_stats` index.

**Frontend** (http://localhost:5173):

```powershell
cd client
npm install
npm run dev
```

Other client scripts: `npm run build`, `npm run preview`, `npm run lint`.

## API

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/dive/today` | Returns seven random prompts (`id`, `category`); valid answers never leave the server here. |
| `POST` | `/api/dive/submit` | Accepts `{ promptId, answer, timedOut }`, returns `{ valid, tier, points, metersAdded, sampleRareAnswers }`. |

## Configuration

Settings live in `server/appsettings.json`:

| Key | Default | Purpose |
| --- | --- | --- |
| `MongoDB:ConnectionString` | `mongodb://localhost:27017` | MongoDB connection |
| `MongoDB:DatabaseName` | `MyAppDb` | Database name |
| `Ollama:BaseUrl` | `http://localhost:11434` | Ollama endpoint |
| `Ollama:Model` | `qwen2.5:3b` | Model used to judge answers |
| `Ollama:TimeoutSeconds` | `10` | Judge request timeout |

The backend URL is defined in `server/Properties/launchSettings.json` (`http://localhost:5000`); the frontend dev server uses Vite's default port `5173`, and the client calls `http://localhost:5000/api/dive`.

## Project Structure

```text
Clone-Krillion/
├── client/                        # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── api/dive.ts            # API client (GET /today, POST /submit)
│   │   ├── types/dive.ts          # Shared request/response/tier types
│   │   ├── App.tsx                # Game flow, dive animation, scoring UI
│   │   ├── App.css
│   │   ├── index.css
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig*.json
├── server/                        # ASP.NET Core Minimal API (.NET 10)
│   ├── Program.cs                 # DI, CORS, seeding, endpoint mapping
│   ├── Endpoints/DiveEndpoints.cs # /api/dive/today and /api/dive/submit
│   ├── Services/OllamaJudge.cs    # LLM answer validation and base tiering
│   ├── Data/Tiers.cs              # Tier definitions, points, popularity decay
│   ├── Data/PromptSeeder.cs       # Seed prompts and stats index
│   ├── Models/DiveModels.cs       # Mongo documents and API records
│   ├── Properties/launchSettings.json
│   ├── appsettings.json
│   └── DiveApi.csproj
├── start.bat                      # One-click start (minimized, opens browser)
├── start.ps1                      # Start logic: ports, spawn, health wait
├── stop.bat                       # One-click stop
├── stop.ps1                       # Kills listeners on ports 5000 and 5173
└── README.md
```
