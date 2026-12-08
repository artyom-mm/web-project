# Welcome and Suggestions

A small FastAPI app with a welcome page and a suggestion form. Submitted suggestions are stored in `data/suggestions.json` and shown on the page.

## Run with Docker

From the project directory, start the app with:

```sh
docker compose up --build
```

Open [http://localhost:8000](http://localhost:8000). Backend Python changes restart the app automatically. Frontend changes are served from your local files; refresh the browser to see them. Stop it with `Ctrl+C`, or run `docker compose down`.

The spinning Maxwell viewer is available at `/static/spinningcat.html` and is linked from the home page.

## Site icon

Add your SVG artwork to `assets/icon.svg` to set the browser tab icon on both pages. To use a different icon for a page, change that page's `rel="icon"` link to the SVG's path under `/assets`.

## Run locally

```sh
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --reload
```

Then open [http://localhost:8000](http://localhost:8000).

For docs, open http://localhost:8000/docs/