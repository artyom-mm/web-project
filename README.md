# Welcome and Suggestions

A small FastAPI app with a welcome page, YouTube link player, chat window, and suggestion form. The app requires login before showing the page features or accepting suggestion/chat API requests. Suggestions and the latest 100 chat messages are stored in `data/suggestions.json` and `data/chat_messages.json`.

## Run with Docker

From the project directory, start the app with:

```sh
docker compose up --build
```

Open [http://localhost:8000](http://localhost:8000). On first startup, the app creates `APP_PASSCODE` in `.env` with a random eight-letter passcode if it is missing or blank; open `.env` to get the passcode. Anyone with this shared passcode can log in using any username, so keep `.env` private. Backend Python changes restart the app automatically. Frontend changes are served from your local files; refresh the browser to see them. Chat messages refresh every three seconds. Stop it with `Ctrl+C`, or run `docker compose down`.

The app also creates a private session-signing key in `.env`. For an HTTPS deployment, set `APP_COOKIE_SECURE=true`.

The spinning Maxwell viewer is available at `/static/spinningcat.html` and is linked from the home page.

The home page sections are maintained as separate HTML fragments in `frontend/pages/` and loaded into `frontend/index.html`.

**RECCOMMENDED**: Set an admin password in the .env, default for every application is set in the backend as:

<div style="border:1px solid #ffffff; color:rgb(255,0,0); padding: 5px;">
admin
</div>

-----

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


## Credits
 `Sounds:`
 
- [maxwell song ](https://www.youtube.com/watch?v=kOG0_qjKWEI)
 
- [oiia song ](https://www.youtube.com/watch?v=IxX_QHay02M)
 

 `Models:`
 
 - [oiia cat model from sketchfab](https://sketchfab.com/3d-models/oiiaioooooiai-cat-30d27bf7fb224849b76e208a6eccdb36)
 - [maxwell cat (dingus)](https://sketchfab.com/3d-models/maxwell-the-cat-dingus-2ca7f3c1957847d6a145fc35de9046b0)


### 
    If the author of said assets requests a removal, I shall comply to do so.