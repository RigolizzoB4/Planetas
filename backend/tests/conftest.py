"""Deixa os testes rodarem sem infraestrutura.

Sem REACT_APP_BACKEND_URL, sobe o server.py deste repo aqui mesmo (uvicorn em thread, 127.0.0.1,
porta livre) com banco em memoria (mongomock-motor). Com a variavel definida nada muda: os testes
vao contra o servidor indicado, como antes.
"""
import os
import socket
import sys
import threading
import time
from pathlib import Path
from typing import Callable

import pytest

BACKEND_DIR = Path(__file__).resolve().parents[1]


def _start_local_server() -> Callable[[], None]:
    sys.path.insert(0, str(BACKEND_DIR))
    import server
    import uvicorn
    from mongomock_motor import AsyncMongoMockClient

    server.db = AsyncMongoMockClient()[server.db_name]
    sock = socket.socket()
    sock.bind(("127.0.0.1", 0))  # porta livre escolhida pelo sistema
    uvicorn_server = uvicorn.Server(uvicorn.Config(server.app, log_level="warning"))
    thread = threading.Thread(target=uvicorn_server.run, kwargs={"sockets": [sock]}, daemon=True)
    thread.start()
    deadline = time.monotonic() + 20
    while not uvicorn_server.started:
        if not thread.is_alive() or time.monotonic() > deadline:
            raise RuntimeError("servidor de teste nao subiu")
        time.sleep(0.05)
    os.environ["REACT_APP_BACKEND_URL"] = f"http://127.0.0.1:{sock.getsockname()[1]}"

    def stop() -> None:
        uvicorn_server.should_exit = True
        thread.join(timeout=10)

    return stop


# No corpo do modulo, e nao num hook: o modulo de teste le REACT_APP_BACKEND_URL ao ser importado,
# e o conftest da pasta e sempre importado antes dele, seja qual for a forma de chamar o pytest.
_stop_local_server = None if os.environ.get("REACT_APP_BACKEND_URL") else _start_local_server()


def pytest_sessionfinish(session: pytest.Session) -> None:
    if _stop_local_server:
        _stop_local_server()


@pytest.fixture
def backend_textures() -> None:
    """Pula o teste quando o servidor local nao tem as texturas 2k_* (removidas do repo no commit 301c1a5)."""
    if _stop_local_server and not any((BACKEND_DIR / "textures").glob("2k_*")):
        pytest.skip("backend/textures nao tem as texturas 2k_* (removidas do repo no commit 301c1a5)")
