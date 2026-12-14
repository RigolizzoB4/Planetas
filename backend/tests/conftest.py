"""Executa os testes da API em loopback com um banco em memória por sessão."""
import socket
import threading
import time
from pathlib import Path
from runpy import run_path

import motor.motor_asyncio
import pytest
import uvicorn
from mongomock_motor import AsyncMongoMockClient

BACKEND_DIR = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="session")
def base_url():
    with pytest.MonkeyPatch.context() as patch:
        patch.setenv("MONGO_URL", "mongodb://127.0.0.1")
        patch.setenv("DB_NAME", "planetas_test")
        patch.setenv("no_proxy", "127.0.0.1")
        patch.setattr(motor.motor_asyncio, "AsyncIOMotorClient", AsyncMongoMockClient)
        app = run_path(str(BACKEND_DIR / "server.py"))["app"]

        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            api = uvicorn.Server(uvicorn.Config(app, log_level="warning"))
            thread = threading.Thread(target=api.run, kwargs={"sockets": [sock]}, daemon=True)
            thread.start()
            try:
                deadline = time.monotonic() + 20
                while not api.started:
                    if not thread.is_alive() or time.monotonic() > deadline:
                        raise RuntimeError("servidor de teste não subiu")
                    time.sleep(0.05)
                yield f"http://127.0.0.1:{sock.getsockname()[1]}"
            finally:
                api.should_exit = True
                thread.join(timeout=10)


@pytest.fixture
def backend_textures() -> None:
    """Pula o teste quando o servidor local não tem as texturas 2k_* removidas em 301c1a5."""
    if not any((BACKEND_DIR / "textures").glob("2k_*")):
        pytest.skip("backend/textures não tem as texturas 2k_* (removidas do repo no commit 301c1a5)")
