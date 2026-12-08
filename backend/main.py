import asyncio
import json
from pathlib import Path
from threading import Lock

import backend.libs.sbxPromise as Promise

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent.parent
SUGGESTIONS_FILE = BASE_DIR / "data" / "suggestions.json"
CHAT_MESSAGES_FILE = BASE_DIR / "data" / "chat_messages.json"
SUGGESTIONS_FILE.parent.mkdir(parents=True, exist_ok=True)
if not SUGGESTIONS_FILE.exists():
    SUGGESTIONS_FILE.write_text("[]\n", encoding="utf-8")
if not CHAT_MESSAGES_FILE.exists():
    CHAT_MESSAGES_FILE.write_text("[]\n", encoding="utf-8")
suggestions_lock = Lock()
chat_messages_lock = Lock()

app = FastAPI(title="Welcome")
app.mount("/static", StaticFiles(directory=BASE_DIR / "frontend"), name="static")
app.mount("/assets", StaticFiles(directory=BASE_DIR / "assets"), name="assets")


class SuggestionInput(BaseModel):
    model_config = {"str_strip_whitespace": True}

    name: str = Field(min_length=1, max_length=100)
    suggestion: str = Field(min_length=1, max_length=2000)


class Suggestion(SuggestionInput):
    pass


class ChatMessageInput(BaseModel):
    model_config = {"str_strip_whitespace": True}

    name: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=1000)


class ChatMessage(ChatMessageInput):
    pass


@app.get("/", include_in_schema=False)
def home() -> FileResponse:
    return FileResponse(BASE_DIR / "frontend" / "index.html")


@app.get("/api/chat", response_model=list[ChatMessage])
def list_chat_messages() -> list[ChatMessage]:
    with chat_messages_lock:
        with CHAT_MESSAGES_FILE.open(encoding="utf-8") as file:
            data = json.load(file)
    return [ChatMessage.model_validate(item) for item in data]


@app.post("/api/chat", response_model=ChatMessage, status_code=201)
def create_chat_message(submission: ChatMessageInput) -> ChatMessage:
    message = ChatMessage(**submission.model_dump())
    with chat_messages_lock:
        with CHAT_MESSAGES_FILE.open(encoding="utf-8") as file:
            data = json.load(file)
        data.append(message.model_dump())
        data = data[-100:]
        with CHAT_MESSAGES_FILE.open("w", encoding="utf-8") as file:
            json.dump(data, file, ensure_ascii=False, indent=2)
            file.write("\n")
    return message


@app.post("/api/promise")
async def create_promise() -> dict:
    async def async_task() -> str:
        await Promise._resolve(asyncio.sleep(1))
        return "Promise resolved!"

    promise = Promise.Promise(async_task)
    result = await promise.execute()
    return {"message": result}


@app.get("/api/suggestions", response_model=list[Suggestion])
def list_suggestions() -> list[Suggestion]:
    with suggestions_lock:
        with SUGGESTIONS_FILE.open(encoding="utf-8") as file:
            data = json.load(file)
    return [Suggestion.model_validate(item) for item in data]


@app.post("/api/suggestions", response_model=Suggestion, status_code=201)
def create_suggestion(submission: SuggestionInput) -> Suggestion:
    suggestion = Suggestion(**submission.model_dump())
    with suggestions_lock:
        with SUGGESTIONS_FILE.open(encoding="utf-8") as file:
            data = json.load(file)
        data.append(suggestion.model_dump())
        with SUGGESTIONS_FILE.open("w", encoding="utf-8") as file:
            json.dump(data, file, ensure_ascii=False, indent=2)
            file.write("\n")
    return suggestion
