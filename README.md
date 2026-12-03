# Welcome and Suggestions

A small FastAPI app with a welcome page and a suggestion form. Submitted suggestions are stored in `backend/suggestions.json` and shown on the page.

## Run with Docker

From the project directory, start the app with:

```sh
docker compose up --build
```

Open [http://localhost:8000](http://localhost:8000). Stop it with `Ctrl+C`, or run `docker compose down`.

## Run locally

```sh
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --reload
```

Then open [http://localhost:8000](http://localhost:8000).
