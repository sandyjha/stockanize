"""
FastAPI proxy shim that spawns the real Node.js/Express backend on port 8002
and forwards all HTTP traffic from supervisor's port 8001 to it.
This is required because the Kubernetes ingress + supervisor config in this
Emergent environment is fixed to `uvicorn server:app` on port 8001, but the
uploaded Stockanize WMS project is a Node.js/Express + Prisma + PostgreSQL app.
"""
import os
import subprocess
import atexit
import signal
import time
from pathlib import Path

import httpx
from fastapi import FastAPI, Request, Response
from fastapi.responses import StreamingResponse

BACKEND_DIR = Path(__file__).parent
NODE_PORT = int(os.environ.get("NODE_PORT", "8002"))
NODE_URL = f"http://127.0.0.1:{NODE_PORT}"

app = FastAPI(title="Stockanize WMS Proxy")
_node_proc: subprocess.Popen | None = None
_client: httpx.AsyncClient | None = None


def _start_node():
    global _node_proc
    if _node_proc and _node_proc.poll() is None:
        return
    env = os.environ.copy()
    env["NODE_PORT"] = str(NODE_PORT)
    _node_proc = subprocess.Popen(
        ["node", "src/server.js"],
        cwd=str(BACKEND_DIR),
        env=env,
        stdout=open("/var/log/supervisor/node.out.log", "ab"),
        stderr=open("/var/log/supervisor/node.err.log", "ab"),
        preexec_fn=os.setsid,
    )


def _stop_node():
    global _node_proc
    if _node_proc and _node_proc.poll() is None:
        try:
            os.killpg(os.getpgid(_node_proc.pid), signal.SIGTERM)
        except Exception:
            pass


atexit.register(_stop_node)


@app.on_event("startup")
async def _startup():
    global _client
    _client = httpx.AsyncClient(base_url=NODE_URL, timeout=60.0)
    _start_node()
    # Wait briefly for node to be ready
    for _ in range(50):
        try:
            r = await _client.get("/health")
            if r.status_code == 200:
                break
        except Exception:
            pass
        time.sleep(0.2)


@app.on_event("shutdown")
async def _shutdown():
    if _client:
        await _client.aclose()
    _stop_node()


@app.api_route("/{full_path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"])
async def proxy(request: Request, full_path: str):
    # Ensure node is alive; restart if it died
    if not _node_proc or _node_proc.poll() is not None:
        _start_node()
        time.sleep(0.4)

    url = f"/{full_path}"
    if request.url.query:
        url = f"{url}?{request.url.query}"

    body = await request.body()
    headers = {k: v for k, v in request.headers.items() if k.lower() not in ("host", "content-length")}

    try:
        resp = await _client.request(
            request.method, url, content=body, headers=headers, follow_redirects=False,
        )
    except httpx.ConnectError:
        return Response("Backend not ready", status_code=503)

    filtered = {k: v for k, v in resp.headers.items() if k.lower() not in ("content-encoding", "transfer-encoding", "content-length", "connection")}
    return Response(content=resp.content, status_code=resp.status_code, headers=filtered, media_type=resp.headers.get("content-type"))
