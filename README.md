# OutreachBot

An AI-powered job outreach automation tool. Add companies you want to apply to, let the bot analyze each one, pick the best matching CV from your profile, and generate a personalized outreach email ready to send via Gmail.

---

# ⚠️ DISCLAIMER

> **This project was built purely for learning and practice.**
> It was created to get hands-on experience with .NET 10, Angular 17, and integrating a local AI model via Ollama.
> It is **not** intended for real-world use, has not been audited, and has **not** been deployed to any production environment.
> Use it at your own risk.

---

## How It Works

1. **Set up your profile** — add your personal info, upload one or more CVs with skill tags, and link your portfolio.
2. **Add companies** — paste in company names and websites, individually or in bulk.
3. **Run analysis** — for each company the bot searches the web (via Serper/Google), analyzes the company's industry, tech stack, and culture, and scans for open positions.
4. **Review the generated email** — the AI model picks the most relevant CV and writes a short, personalized outreach email tailored to that specific company.
5. **Send or skip** — approve to open Gmail pre-filled with the message, or skip to move on.

---

## Tech Stack

| Layer      | Technology                         |
| ---------- | ---------------------------------- |
| Backend    | .NET 10 (ASP.NET Core Web API)     |
| Frontend   | Angular 17 (standalone components) |
| Database   | SQLite via Entity Framework Core   |
| AI (local) | Ollama — `qwen2.5:14b`             |
| Web search | Serper API (Google Search)         |

---

## Project Structure

```
outreach-app/
├── backend/
│   └── OutreachBot/
│       ├── Controllers/
│       │   ├── ProfileController.cs      # /api/profile endpoints
│       │   ├── CompaniesController.cs    # /api/companies endpoints
│       │   └── OutreachController.cs     # /api/outreach endpoints
│       ├── Services/
│       │   ├── AnthropicService.cs       # Ollama LLM calls
│       │   ├── WebSearchService.cs       # Serper API search
│       │   ├── CompanyAnalysisService.cs # Company analysis pipeline
│       │   └── OutreachService.cs        # Email generation + actions
│       ├── Models/
│       │   ├── UserProfile.cs            # UserProfile, CvFile, PortfolioLink
│       │   ├── Company.cs                # Company, CompanyAnalysis, CompanyStatus
│       │   └── OutreachResult.cs         # OutreachResult entity
│       ├── DTOs/
│       │   ├── ProfileDtos.cs
│       │   ├── CompanyDtos.cs
│       │   └── OutreachDtos.cs
│       └── Data/
│           └── AppDbContext.cs
└── frontend/
    └── src/app/
        ├── components/
        │   ├── onboarding/               # Profile setup wizard
        │   ├── dashboard/                # Overview + stats
        │   ├── companies/                # Company list + slide-in panel
        │   ├── company-detail/           # Full company detail page
        │   └── profile-setup/            # Edit profile
        ├── shared/
        │   ├── toast.component.*         # Toast notification system
        │   └── toast.service.ts
        ├── models/
        │   ├── profile.models.ts
        │   └── company.models.ts
        ├── services/
        │   └── api.service.ts
        └── guards/
            └── auth.guard.ts
```

---

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 18+](https://nodejs.org/) and Angular CLI (`npm install -g @angular/cli`)
- [Ollama](https://ollama.ai/) running locally with `qwen2.5:14b` pulled:
  ```bash
  ollama pull qwen2.5:14b
  ```
- A [Serper API key](https://serper.dev/) (free tier available)

---

## Quick Start

### 1. Configuration

Copy the example config and fill in your keys:

```bash
cp backend/OutreachBot/appsettings.example.json backend/OutreachBot/appsettings.json
```

Edit `appsettings.json`:

```json
{
  "Ollama": {
    "Url": "http://localhost:11434/api/chat",
    "Model": "qwen2.5:14b"
  },
  "ConnectionStrings": {
    "Default": "Data Source=outreach.db"
  },
  "Search": {
    "SerperApiKey": "YOUR_SERPER_API_KEY"
  }
}
```

The SQLite database is created automatically on first run — no migration step needed.

### 2. Backend

```bash
cd backend/OutreachBot
dotnet restore
dotnet run
```

- API: `http://localhost:5000`
- Swagger UI: `http://localhost:5000/swagger`

### 3. Frontend

```bash
cd frontend
npm install
ng serve
```

- App: `http://localhost:4200`

---

## API Endpoints

| Method   | Route                           | Description                       |
| -------- | ------------------------------- | --------------------------------- |
| `GET`    | `/api/profile`                  | Get user profile                  |
| `POST`   | `/api/profile`                  | Create or update profile          |
| `POST`   | `/api/profile/cv`               | Upload a CV file                  |
| `DELETE` | `/api/profile/cv/{id}`          | Delete a CV                       |
| `POST`   | `/api/profile/portfolio`        | Add portfolio link                |
| `DELETE` | `/api/profile/portfolio/{id}`   | Remove portfolio link             |
| `GET`    | `/api/companies`                | List all companies                |
| `POST`   | `/api/companies`                | Add a company                     |
| `POST`   | `/api/companies/bulk`           | Add multiple companies            |
| `DELETE` | `/api/companies/{id}`           | Delete a company                  |
| `PATCH`  | `/api/companies/{id}/status`    | Update company status             |
| `POST`   | `/api/outreach/analyze`         | Trigger AI analysis for a company |
| `POST`   | `/api/outreach/action`          | Record send or skip decision      |
| `POST`   | `/api/outreach/regenerate-mail` | Regenerate outreach email         |

---

## Features

- Multi-step onboarding wizard (profile → CVs → portfolio)
- Multiple CV support with skill tags — AI picks the best match per company
- Single and bulk company import
- AI-driven company analysis: description, industry, tech stack, culture
- Open job position detection with direct links
- Personalized outreach email generation (subject + body)
- Gmail deep-link — opens a pre-filled compose window
- Dashboard with sent / replied / conversion rate stats
- Status tracking per company: Pending → Analyzed → Sent → Replied / Rejected / Skipped
- Toast notification system
- Swagger UI for API exploration
