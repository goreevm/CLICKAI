"""Локальный прототип API КЛИКАЙ AI. Только синтетические данные.

Запуск: python backend/app.py
Открыть: http://127.0.0.1:8000/demo
Слушает исключительно 127.0.0.1. Не предназначен для публичного размещения.
"""
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import json
import sqlite3
import uuid
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "clickai-dev.sqlite3"
HOST = "127.0.0.1"
PORT = 8000
SERVICES = {
    "Анализ конкурентов",
    "Анализ рынка",
    "Анализ продвижения",
    "Комплексный анализ бизнеса",
    "Пока не определился(ась)",
}
CONSENT_VERSION = "prototype-2026-12-22"


def connect_db():
    DATA_DIR.mkdir(exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    db.execute("""
        CREATE TABLE IF NOT EXISTS leads (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            contact TEXT NOT NULL,
            service TEXT NOT NULL,
            message TEXT,
            consent_version TEXT NOT NULL,
            consent_at TEXT NOT NULL,
            created_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'new'
        )
    """)
    return db


def validate_lead(data):
    if not isinstance(data, dict):
        raise ValueError("Ожидается JSON-объект")
    name = data.get("name")
    contact = data.get("contact")
    service = data.get("service")
    message = data.get("message", "")
    consent = data.get("consent")
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 120:
        raise ValueError("Укажите имя (до 120 символов)")
    if not isinstance(contact, str) or not contact.strip() or len(contact.strip()) > 200:
        raise ValueError("Укажите контакт (до 200 символов)")
    if not isinstance(service, str) or service not in SERVICES:
        raise ValueError("Выберите услугу из списка")
    if not isinstance(message, str) or len(message) > 3000:
        raise ValueError("Описание задачи должно быть не длиннее 3000 символов")
    if consent is not True:
        raise ValueError("Для теста необходимо явно подтвердить согласие")
    return name.strip(), contact.strip(), service, message.strip()


class Handler(BaseHTTPRequestHandler):
    server_version = "ClickAI-LocalPrototype/0.2"

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            return self.send_json(200, {"ok": True, "mode": "local-prototype"})
        if self.path == "/demo":
            body = (ROOT / "demo.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        return self.send_json(404, {"error": "not_found"})

    def do_POST(self):
        if self.path != "/api/leads":
            return self.send_json(404, {"error": "not_found"})
        if "application/json" not in self.headers.get("Content-Type", ""):
            return self.send_json(415, {"error": "content_type_must_be_json"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return self.send_json(400, {"error": "invalid_content_length"})
        if length < 1 or length > 12000:
            return self.send_json(413, {"error": "invalid_body_size"})
        try:
            data = json.loads(self.rfile.read(length))
            name, contact, service, message = validate_lead(data)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return self.send_json(400, {"error": "invalid_json"})
        except ValueError as exc:
            return self.send_json(400, {"error": str(exc)})

        now = datetime.now(timezone.utc).isoformat()
        lead_id = str(uuid.uuid4())
        with connect_db() as db:
            db.execute(
                """INSERT INTO leads
                (id, name, contact, service, message, consent_version,
                 consent_at, created_at, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new')""",
                (lead_id, name, contact, service, message,
                 CONSENT_VERSION, now, now),
            )
        return self.send_json(201, {"ok": True, "request_id": lead_id})

    def log_message(self, fmt, *args):
        print("HTTP request processed")


if __name__ == "__main__":
    if HOST != "127.0.0.1":
        raise RuntimeError("Прототип разрешено запускать только на localhost")
    connect_db().close()
    print(f"КЛИКАЙ AI local API: http://{HOST}:{PORT}/demo")
    HTTPServer((HOST, PORT), Handler).serve_forever()
