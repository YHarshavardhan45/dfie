# DIGITAL FOOTPRINT INVESTIGATION ENGINE

**Uncover Connections. Verify Evidence. Detect Coordinated Misinformation.**

DFIE is an evidence-first public-information research dashboard built for local demos and hackathon presentations. It organizes source records, claims and potential relationships, while making uncertainty and limitations visible.

> **Important:** DFIE's included analyzer performs local matching against bundled sample data. It does not retrieve or verify external web pages. Similar wording, shared links and graph edges are leads for human review, not proof of coordination, intent or wrongdoing. The sample dataset uses reserved `.example` domains and is fictional.

## Features

- Dashboard metrics and activity charts backed by the local SQLite dataset.
- Investigation history with query matching against the sample corpus.
- Public URL recording for manual review; no authentication bypass or page scraping.
- Evidence explorer with source references, claim context and descriptive reliability labels.
- Interactive Cytoscape network graph of investigations, domains, sources and claims.
- Pattern review that distinguishes automated signals from verified facts.
- Investigation report preview and PDF export.
- Responsive dark dashboard, loading and API error states, sample investigation workflow.

## Stack

- React 18, Vite, Tailwind CSS and custom responsive styling
- FastAPI and SQLite
- Cytoscape.js, Recharts, Lucide React, jsPDF

## Requirements

- Python 3.10+
- Node.js 18+
- npm

## Run locally

In a terminal, start the API:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --reload
```

In a second terminal, install and start the frontend:

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal (typically `http://localhost:5173`). The API is available at `http://localhost:8000`; its interactive API documentation is at `http://localhost:8000/docs`.

The SQLite database is created as `backend/dfie.sqlite3` on API startup and seeded once from `backend/sample_data.json`. Delete that database file to reset the local demo. The file is ignored by Git.

To point the frontend at another API origin, create a local `.env` file:

```env
VITE_API_BASE=http://localhost:8000
```

For a frontend hosted on a different origin, set the backend `DFIE_CORS_ORIGINS` environment variable to a comma-separated allowlist of trusted origins (for example `https://your-site.example`).

## Demonstration flow

1. Open **Overview** and review the sample metrics and pattern caveat.
2. Select **New investigation** and search for `coastal water contamination`.
3. Review the matching sample sources and their limitations.
4. Open **Evidence explorer** or **Connection map** to inspect source records and links.
5. Open **Reports** and export the selected report as PDF.
6. Submit a public URL to record it for manual review; DFIE does not fetch its contents.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | API status and analysis mode |
| `GET` | `/api/dashboard` | Investigation, source, pattern and dashboard data |
| `GET` | `/api/evidence` | Source-to-claim evidence records |
| `GET` | `/api/graph` | Graph nodes and edges |
| `POST` | `/api/analyze` | Local sample-corpus comparison and investigation history |

`POST /api/analyze` accepts JSON such as `{"query":"coastal water contamination"}`. Queries are matched locally; valid public URLs are recorded but are never fetched. No external API keys or secrets are required.

## Responsible-use note

Use only lawful, publicly accessible information and follow platform terms. Do not use DFIE to target, harass, dox or profile private individuals. Verify original sources, dates, context and independent corroboration before sharing conclusions. DFIE does not determine truth, attribute intent, or establish that any accounts or publishers coordinated.

## License

No license is currently specified. Add a license before redistributing this project.
