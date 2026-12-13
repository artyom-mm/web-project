import asyncio
import hmac
import json
import os
from pathlib import Path
import secrets
import string
from collections.abc import Callable
from threading import Lock
from time import monotonic
import subprocess

# init module
import backend.__init__ as init  # Ensure backend package is initialized

from dotenv import dotenv_values, set_key
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from starlette.middleware.sessions import SessionMiddleware

if __name__ == "__main__":
    init.init();
    raise RuntimeError("This module is not intended to be run directly. Use initSite.sh or a WSGI server like uvicorn or gunicorn.")

# Custom libraries
import backend.libs.sbxPromise as Promise
import backend.libs.hashingLib as hashingLib

# Constants and configuration
BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = Path(os.environ.get("APP_ENV_FILE") or BASE_DIR / ".env")


def load_or_create_setting(key: str, generate: Callable[[], str]) -> str:
    file_values = dotenv_values(ENV_FILE) if ENV_FILE.is_file() else {}
    value = os.environ.get(key, "").strip() or str(file_values.get(key) or "").strip()
    if not value:
        value = generate()
        set_key(str(ENV_FILE), key, value, quote_mode="never")
    return value

def loadSetting(key: str) -> str:
    file_values = dotenv_values(ENV_FILE) if ENV_FILE.is_file() else {}
    value = os.environ.get(key, "").strip() or str(file_values.get(key) or "").strip()
    # if not value:
    #     return ""
        #raise RuntimeError(f"Setting '{key}' is not set in environment variables or .env file.")
    return value

# Load or create settings
PASSCODE = load_or_create_setting(
    "APP_PASSCODE",
    lambda: "".join(secrets.choice(string.ascii_letters) for _ in range(8)),
)
ADMIN_PASSCODE = loadSetting("APP_ADMIN_PASSCODE")
if ADMIN_PASSCODE == "":
    ADMIN_PASSCODE = "admin"
SESSION_SECRET = load_or_create_setting("APP_SESSION_SECRET", lambda: secrets.token_urlsafe(32))
file_values = dotenv_values(ENV_FILE)
COOKIE_SECURE = (
    os.environ.get("APP_COOKIE_SECURE")
    or str(file_values.get("APP_COOKIE_SECURE") or "")
).lower() in {"1", "true", "yes", "on"}

SUGGESTIONS_FILE = BASE_DIR / "data" / "suggestions.json"
CHAT_MESSAGES_FILE = BASE_DIR / "data" / "chat_messages.json"
SUGGESTIONS_FILE.parent.mkdir(parents=True, exist_ok=True)
if not SUGGESTIONS_FILE.exists():
    SUGGESTIONS_FILE.write_text("[]\n", encoding="utf-8")
if not CHAT_MESSAGES_FILE.exists():
    CHAT_MESSAGES_FILE.write_text("[]\n", encoding="utf-8")
suggestions_lock = Lock()
chat_messages_lock = Lock()
login_lock = Lock()
login_failures: dict[str, tuple[int, float]] = {}

# FastAPI app and middleware
app = FastAPI(title="Welcome")
app.add_middleware(
    SessionMiddleware,
    secret_key=SESSION_SECRET,
    max_age=60 * 60 * 24 * 7,
    same_site="strict",
    https_only=COOKIE_SECURE,
)
app.mount("/static", StaticFiles(directory=BASE_DIR / "frontend"), name="static")
app.mount("/assets", StaticFiles(directory=BASE_DIR / "assets"), name="assets")

# Classes

class SuggestionInput(BaseModel):
    model_config = {"str_strip_whitespace": True}

    suggestion: str = Field(min_length=1, max_length=2000)


class Suggestion(BaseModel):
    name: str
    suggestion: str


class ChatMessageInput(BaseModel):
    model_config = {"str_strip_whitespace": True}

    message: str = Field(min_length=1, max_length=1000)


class ChatMessage(BaseModel):
    name: str
    message: str


class LoginInput(BaseModel):
    model_config = {"str_strip_whitespace": True}

    username: str = Field(min_length=1, max_length=100)
    passcode: str = Field(min_length=1, max_length=100)


hashInstance = hashingLib.HashingLib()

def get_current_username(request: Request) -> str:
    username = request.session.get("username")
    if not isinstance(username, str) or not username:
        raise HTTPException(status_code=401, detail="Log in to continue.")
    return username

# API Routes and Endpoints
@app.get("/", include_in_schema=False)
def home() -> FileResponse:
    return FileResponse(BASE_DIR / "frontend" / "index.html")


@app.get("/api/session")
def get_session(request: Request) -> dict[str, str | None]:
    username = request.session.get("username")
    return {"username": username if isinstance(username, str) else None}


@app.post("/api/login")
def login(credentials: LoginInput, request: Request) -> dict[str, str]:
    client_ip = request.client.host if request.client else "unknown"
    now = monotonic()

    passcode_to_check = ADMIN_PASSCODE if credentials.username == "admin" else PASSCODE
    hashedPasscodeToCheck = hashInstance.passwordHash(passcode_to_check, salt=None, sha512=True)
    hashedInputPasscode = hashInstance.passwordHash(credentials.passcode, salt=None, sha512=True)


    with login_lock:
        attempts = login_failures.get(client_ip)
        if attempts is not None and attempts[1] > now and attempts[0] >= 5:
            raise HTTPException(status_code=429, detail="Too many attempts. Try again in 15 minutes.")
        if attempts is not None and attempts[1] <= now:
            login_failures.pop(client_ip, None)

    if not hmac.compare_digest(hashedInputPasscode, hashedPasscodeToCheck):
        with login_lock:
            attempts = login_failures.get(client_ip)
            count = attempts[0] + 1 if attempts is not None and attempts[1] > now else 1
            login_failures[client_ip] = (count, now + 15 * 60)
        raise HTTPException(status_code=401, detail="Incorrect username or passcode.")

    with login_lock:
        login_failures.pop(client_ip, None)
    request.session.clear()
    request.session["username"] = credentials.username
    return {"username": credentials.username}


@app.post("/api/logout")
def logout(request: Request) -> dict[str, bool]:
    request.session.clear()
    return {"logged_out": True}


@app.get("/api/chat", response_model=list[ChatMessage])
def list_chat_messages(_: str = Depends(get_current_username)) -> list[ChatMessage]:
    with chat_messages_lock:
        with CHAT_MESSAGES_FILE.open(encoding="utf-8") as file:
            data = json.load(file)
    return [ChatMessage.model_validate(item) for item in data]


def adminCommands(username:str,cmd:str) -> dict[str,bool | str]:
    if username != "admin":
        return {
            "success": False,
            "message": "Unauthorized: Only admin can execute commands."
        }
    try:
        # result = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=10)
        # return result.stdout if result.returncode == 0 else f"Error: {result.stderr}"
        if cmd == "clear_chat":
            with chat_messages_lock:
                with CHAT_MESSAGES_FILE.open("w", encoding="utf-8") as file:
                    json.dump([], file, ensure_ascii=False, indent=2)
                    file.write("\n")
            return {
                "success": True,
                "message": "Chat messages cleared."
            }
        elif cmd == "ping":
            result = subprocess.run("ping -c 4 google.com", shell=True, capture_output=True, text=True, timeout=10)
            return {
                "success": True,
                "message": "pong"
            }

        elif cmd == "clear_suggestions":
            with suggestions_lock:
                with SUGGESTIONS_FILE.open("w", encoding="utf-8") as file:
                    json.dump([], file, ensure_ascii=False, indent=2)
                    file.write("\n")
            return {
                "success": True,
                "message": "Suggestions cleared."
            }
        else:
            return {
                "success": True,
                "message": f"Executed command: {cmd}"
            }  # Placeholder for actual command execution
    except Exception as e:
        return {
            "success": False,
            "message": f"Exception occurred: {str(e)}"
        }

@app.post("/api/chat", response_model=ChatMessage, status_code=201)
def create_chat_message(submission: ChatMessageInput,username: str = Depends(get_current_username),) -> ChatMessage:
    message = ChatMessage(name=username, message=submission.message)
    if message.message.startswith("/admin "):
        command = message.message[len("/admin "):].strip()
        adminResponse = adminCommands(username, command)
        if not adminResponse["success"]:
            raise HTTPException(status_code=403, detail=adminResponse["message"])
        message.message = f"Admin command executed: {adminResponse['message']}"
    with chat_messages_lock:
        with CHAT_MESSAGES_FILE.open(encoding="utf-8") as file:
            data = json.load(file)
        data.append(message.model_dump())
        data = data[-100:]
        with CHAT_MESSAGES_FILE.open("w", encoding="utf-8") as file:
            json.dump(data, file, ensure_ascii=False, indent=2)
            file.write("\n")
    return message


@app.put("/api/chat", response_model=ChatMessage)
def updateChat():
    return {"name": "system", "message": "Update chat endpoint is not implemented yet."}

@app.post("/api/promise")
async def create_promise(_: str = Depends(get_current_username)) -> dict:
    async def async_task() -> str:
        await Promise._resolve(asyncio.sleep(1))
        return "Promise resolved!"

    promise = Promise.Promise(async_task)
    result = await promise.execute()
    return {"message": result}


@app.get("/api/suggestions", response_model=list[Suggestion])
def list_suggestions(_: str = Depends(get_current_username)) -> list[Suggestion]:
    with suggestions_lock:
        with SUGGESTIONS_FILE.open(encoding="utf-8") as file:
            data = json.load(file)
    return [Suggestion.model_validate(item) for item in data]


@app.post("/api/suggestions", response_model=Suggestion, status_code=201)
def create_suggestion(submission: SuggestionInput,username: str = Depends(get_current_username),) -> Suggestion:
    suggestion = Suggestion(name=username, suggestion=submission.suggestion)
    with suggestions_lock:
        with SUGGESTIONS_FILE.open(encoding="utf-8") as file:
            data = json.load(file)
        data.append(suggestion.model_dump())
        with SUGGESTIONS_FILE.open("w", encoding="utf-8") as file:
            json.dump(data, file, ensure_ascii=False, indent=2)
            file.write("\n")
    return suggestion
    