#!/usr/bin/env python3
"""
Gaon Militia - Zero-dependency Python asyncio HTTP + RFC 6455 WebSocket Multiplayer Server.
Serves static game files from ./public and hosts real-time multiplayer rooms at /ws.
Run: python server.py
"""
import asyncio
import base64
import hashlib
import json
import mimetypes
import os
import random
import socket
import struct
import string
import time
from pathlib import Path
from urllib.parse import unquote, urlparse

BASE_DIR = Path(__file__).resolve().parent
PUBLIC_DIR = BASE_DIR / "public"
HOST = "0.0.0.0"
PORT = int(os.environ.get("PORT", "8080"))

WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/json", ".json")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("image/png", ".png")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("video/mp4", ".mp4")
mimetypes.add_type("audio/mpeg", ".mp3")


def get_lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def gen_room_code() -> str:
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "".join(random.choice(chars) for _ in range(4))


class WSClient:
    def __init__(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter, client_id: str):
        self.reader = reader
        self.writer = writer
        self.id = client_id
        self.name = "Player"
        self.char_id = "boss"
        self.room_code = None
        self.closed = False
        self.lock = asyncio.Lock()

    async def send_frame(self, payload: bytes, opcode: int = 0x1, droppable: bool = False):
        if self.closed:
            return
        transport = self.writer.transport
        if transport is None or transport.is_closing():
            self.closed = True
            return
        # Drop stale movement frames if a slow mobile client backs up (prevents room-wide lag!)
        if droppable and transport.get_write_buffer_size() > 32768:
            return
        length = len(payload)
        header = bytearray([0x80 | (opcode & 0x0F)])
        if length < 126:
            header.append(length)
        elif length < 65536:
            header.append(126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(127)
            header.extend(struct.pack("!Q", length))
        try:
            self.writer.write(bytes(header) + payload)
            if not droppable and transport.get_write_buffer_size() > 16384:
                await self.writer.drain()
        except Exception:
            self.closed = True

    async def send_json(self, payload: dict):
        if self.closed:
            return
        try:
            droppable = payload.get("type") in ("state", "cattle", "bot_state")
            data = json.dumps(payload, separators=(",", ":")).encode("utf-8")
            await self.send_frame(data, opcode=0x1, droppable=droppable)
        except Exception:
            self.closed = True

    async def read_message(self):
        """Read a single RFC 6455 WebSocket message. Returns str or None on close."""
        fragments = bytearray()
        opcode_first = None
        while True:
            try:
                head = await self.reader.readexactly(2)
            except (asyncio.IncompleteReadError, ConnectionError, OSError):
                return None
            b0, b1 = head[0], head[1]
            fin = (b0 & 0x80) != 0
            opcode = b0 & 0x0F
            masked = (b1 & 0x80) != 0
            length = b1 & 0x7F

            if length == 126:
                try:
                    ext = await self.reader.readexactly(2)
                except (asyncio.IncompleteReadError, ConnectionError, OSError):
                    return None
                length = struct.unpack("!H", ext)[0]
            elif length == 127:
                try:
                    ext = await self.reader.readexactly(8)
                except (asyncio.IncompleteReadError, ConnectionError, OSError):
                    return None
                length = struct.unpack("!Q", ext)[0]

            if length > 2_000_000:
                return None

            mask_key = None
            if masked:
                try:
                    mask_key = await self.reader.readexactly(4)
                except (asyncio.IncompleteReadError, ConnectionError, OSError):
                    return None

            try:
                data = await self.reader.readexactly(length) if length > 0 else b""
            except (asyncio.IncompleteReadError, ConnectionError, OSError):
                return None

            if masked and mask_key:
                data = bytes(b ^ mask_key[i & 3] for i, b in enumerate(data))

            if opcode == 0x8:  # Close
                try:
                    await self.send_frame(b"", opcode=0x8)
                except Exception:
                    pass
                return None
            elif opcode == 0x9:  # Ping
                await self.send_frame(data, opcode=0xA)
                continue
            elif opcode == 0xA:  # Pong
                continue
            elif opcode == 0x0:  # Continuation
                fragments.extend(data)
            else:
                opcode_first = opcode
                fragments = bytearray(data)

            if fin:
                if opcode_first in (0x1, 0x2):
                    return fragments.decode("utf-8", errors="ignore")
                return ""


class Room:
    def __init__(self, code: str, host: WSClient, map_id: str, mode: str, score_limit: int, time_limit: int, bot_count: int):
        self.code = code
        self.host_id = host.id
        self.map_id = map_id
        self.mode = mode  # "ffa" or "tdm"
        self.score_limit = score_limit
        self.time_limit = time_limit
        self.bot_count = max(0, min(6, bot_count))
        self.started = False
        self.clients: dict[str, WSClient] = {}
        self.player_meta: dict[str, dict] = {}
        self.created_at = time.time()

    def info(self) -> dict:
        return {
            "code": self.code,
            "hostId": self.host_id,
            "mapId": self.map_id,
            "mode": self.mode,
            "scoreLimit": self.score_limit,
            "timeLimit": self.time_limit,
            "botCount": self.bot_count,
            "started": self.started,
            "playerCount": len(self.clients),
            "players": list(self.player_meta.values()),
        }

    async def broadcast(self, payload: dict, exclude_id: str = None):
        dead = []
        for cid, c in list(self.clients.items()):
            if cid == exclude_id:
                continue
            if c.closed:
                dead.append(cid)
                continue
            await c.send_json(payload)
        for cid in dead:
            self.clients.pop(cid, None)
            self.player_meta.pop(cid, None)


class GameServer:
    def __init__(self):
        self.rooms: dict[str, Room] = {}
        self.clients: dict[str, WSClient] = {}
        self.counter = 0

    def next_id(self) -> str:
        self.counter += 1
        return f"p{self.counter}_{''.join(random.choice(string.ascii_lowercase) for _ in range(3))}"

    def list_rooms(self) -> list[dict]:
        return [
            {
                "code": r.code,
                "mapId": r.map_id,
                "mode": r.mode,
                "playerCount": len(r.clients),
                "botCount": r.bot_count,
                "started": r.started,
            }
            for r in self.rooms.values()
        ]

    async def broadcast_rooms(self):
        payload = {"type": "rooms", "rooms": self.list_rooms()}
        for c in list(self.clients.values()):
            if not c.closed and c.room_code is None:
                await c.send_json(payload)

    async def leave_room(self, client: WSClient):
        code = client.room_code
        if not code or code not in self.rooms:
            client.room_code = None
            return
        room = self.rooms[code]
        room.clients.pop(client.id, None)
        room.player_meta.pop(client.id, None)
        client.room_code = None
        if len(room.clients) == 0:
            self.rooms.pop(code, None)
        else:
            if room.host_id == client.id:
                room.host_id = next(iter(room.clients.keys()))
            await room.broadcast({"type": "player_left", "id": client.id, "room": room.info()})
        await self.broadcast_rooms()

    async def handle_ws_message(self, client: WSClient, raw: str):
        try:
            msg = json.loads(raw)
        except Exception:
            return
        mtype = msg.get("type")

        if mtype == "ping":
            await client.send_json({"type": "pong", "t": msg.get("t", 0)})
            return

        if mtype == "list_rooms":
            await client.send_json({"type": "rooms", "rooms": self.list_rooms()})
            return

        if mtype == "create_room":
            await self.leave_room(client)
            code = gen_room_code()
            while code in self.rooms:
                code = gen_room_code()
            name = str(msg.get("name", "Detective"))[:18].strip() or "Detective"
            char_id = str(msg.get("charId", "boss"))
            map_id = str(msg.get("mapId", "gaon"))
            mode = str(msg.get("mode", "ffa"))
            score_limit = int(msg.get("scoreLimit", 15))
            time_limit = int(msg.get("timeLimit", 240))
            bot_count = int(msg.get("botCount", 3))
            client.name = name
            client.char_id = char_id
            room = Room(code, client, map_id, mode, score_limit, time_limit, bot_count)
            room.clients[client.id] = client
            room.player_meta[client.id] = {"id": client.id, "name": name, "charId": char_id, "team": 0}
            self.rooms[code] = room
            client.room_code = code
            await client.send_json({"type": "room_joined", "yourId": client.id, "room": room.info()})
            await self.broadcast_rooms()
            return

        if mtype == "join_room":
            await self.leave_room(client)
            code = str(msg.get("code", "")).upper().strip()
            room = self.rooms.get(code)
            if not room:
                await client.send_json({"type": "error", "message": f"Room '{code}' nahi mila! Code check karo ya room list refresh karo."})
                return
            if len(room.clients) >= 8:
                await client.send_json({"type": "error", "message": "Room full hai (max 8 players)!"})
                return
            name = str(msg.get("name", "Detective"))[:18].strip() or "Detective"
            char_id = str(msg.get("charId", "boss"))
            client.name = name
            client.char_id = char_id
            team = len(room.clients) % 2
            room.clients[client.id] = client
            room.player_meta[client.id] = {"id": client.id, "name": name, "charId": char_id, "team": team}
            client.room_code = code
            await client.send_json({"type": "room_joined", "yourId": client.id, "room": room.info()})
            await room.broadcast({"type": "player_joined", "room": room.info()}, exclude_id=client.id)
            if room.started:
                await client.send_json({"type": "match_started", "room": room.info(), "seed": 12345})
            await self.broadcast_rooms()
            return

        if mtype == "leave_room":
            await self.leave_room(client)
            await client.send_json({"type": "left_room"})
            return

        if not client.room_code or client.room_code not in self.rooms:
            return
        room = self.rooms[client.room_code]

        if mtype == "update_room" and room.host_id == client.id:
            if "mapId" in msg:
                room.map_id = str(msg["mapId"])
            if "mode" in msg:
                room.mode = str(msg["mode"])
            if "botCount" in msg:
                room.bot_count = max(0, min(6, int(msg["botCount"])))
            if "scoreLimit" in msg:
                room.score_limit = max(5, min(50, int(msg["scoreLimit"])))
            await room.broadcast({"type": "room_updated", "room": room.info()})
            return

        if mtype == "start_match" and room.host_id == client.id:
            room.started = True
            await room.broadcast({"type": "match_started", "room": room.info(), "seed": random.randint(1, 999999)})
            return

        # Real-time game relay events
        if mtype in ("state", "shoot", "throw", "melee", "hit", "kill", "pickup", "cattle", "bot_state", "chat", "respawn", "match_over"):
            msg["from"] = client.id
            if mtype == "state":
                await room.broadcast(msg, exclude_id=client.id)
            elif mtype == "bot_state" and room.host_id == client.id:
                await room.broadcast(msg, exclude_id=client.id)
            elif mtype == "cattle" and room.host_id == client.id:
                await room.broadcast(msg, exclude_id=client.id)
            else:
                await room.broadcast(msg, exclude_id=(client.id if mtype != "chat" else None))

    async def handle_ws(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter, headers: dict):
        key = headers.get("sec-websocket-key", "")
        if not key:
            writer.close()
            return
        accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode("utf-8")).digest()).decode("utf-8")
        response = (
            "HTTP/1.1 101 Switching Protocols\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Accept: {accept}\r\n\r\n"
        )
        writer.write(response.encode("utf-8"))
        await writer.drain()

        # Disable Nagle's algorithm (TCP_NODELAY) for instant low-latency multiplayer packets!
        try:
            sock = writer.get_extra_info("socket")
            if sock is not None:
                sock.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        except Exception:
            pass

        client = WSClient(reader, writer, self.next_id())
        self.clients[client.id] = client
        await client.send_json({"type": "welcome", "id": client.id, "lanIp": get_lan_ip(), "port": PORT})

        try:
            while True:
                msg = await client.read_message()
                if msg is None:
                    break
                if msg:
                    await self.handle_ws_message(client, msg)
        finally:
            client.closed = True
            await self.leave_room(client)
            self.clients.pop(client.id, None)
            try:
                writer.close()
                await writer.wait_closed()
            except Exception:
                pass

    async def handle_http(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
        try:
            request_line = await asyncio.wait_for(reader.readline(), timeout=15)
            if not request_line:
                writer.close()
                return
            parts = request_line.decode("utf-8", errors="ignore").strip().split(" ")
            if len(parts) < 2:
                writer.close()
                return
            method, raw_path = parts[0], parts[1]

            headers = {}
            while True:
                line = await asyncio.wait_for(reader.readline(), timeout=10)
                if not line or line in (b"\r\n", b"\n"):
                    break
                decoded = line.decode("utf-8", errors="ignore").strip()
                if ":" in decoded:
                    k, v = decoded.split(":", 1)
                    headers[k.strip().lower()] = v.strip()

            parsed = urlparse(raw_path)
            path = unquote(parsed.path)

            if path == "/ws" and headers.get("upgrade", "").lower() == "websocket":
                await self.handle_ws(reader, writer, headers)
                return

            if path == "/api/info":
                body = json.dumps({
                    "name": "Gaon Militia",
                    "lanIp": get_lan_ip(),
                    "port": PORT,
                    "rooms": self.list_rooms(),
                    "onlinePlayers": len(self.clients),
                }).encode("utf-8")
                await self.send_http(writer, 200, "OK", "application/json", body)
                return

            if path == "/":
                path = "/index.html"

            # Safe static file lookup
            rel = path.lstrip("/").replace("\\", "/")
            file_path = (PUBLIC_DIR / rel).resolve()
            if not str(file_path).startswith(str(PUBLIC_DIR.resolve())) or not file_path.is_file():
                await self.send_http(writer, 404, "Not Found", "text/plain", b"404 Not Found")
                return

            content = file_path.read_bytes()
            ctype, _ = mimetypes.guess_type(str(file_path))
            ctype = ctype or "application/octet-stream"
            if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
                ctype += "; charset=utf-8"

            # Support HTTP Range requests (required for smooth iOS Safari & Android Chrome MP4 video!)
            range_hdr = headers.get("range", "")
            if range_hdr.startswith("bytes=") and len(content) > 0:
                total = len(content)
                try:
                    spec = range_hdr[6:].split(",")[0].strip()
                    s_str, e_str = spec.split("-", 1)
                    start = int(s_str) if s_str else 0
                    end = int(e_str) if e_str else total - 1
                    start = max(0, min(start, total - 1))
                    end = max(start, min(end, total - 1))
                    chunk = content[start : end + 1]
                    head = (
                        "HTTP/1.1 206 Partial Content\r\n"
                        f"Content-Type: {ctype}\r\n"
                        f"Content-Length: {len(chunk)}\r\n"
                        f"Content-Range: bytes {start}-{end}/{total}\r\n"
                        "Accept-Ranges: bytes\r\n"
                        "Cache-Control: public, max-age=86400\r\n"
                        "Access-Control-Allow-Origin: *\r\n"
                        "Connection: close\r\n\r\n"
                    ).encode("utf-8")
                    writer.write(head + chunk)
                    await writer.drain()
                    return
                except Exception:
                    pass

            cache_hdr = "public, max-age=86400" if ctype == "video/mp4" else "no-cache"
            await self.send_http(writer, 200, "OK", ctype, content, cache=cache_hdr, accept_ranges=(ctype == "video/mp4"))
        except Exception:
            pass
        finally:
            try:
                if not writer.is_closing():
                    writer.close()
                    await writer.wait_closed()
            except Exception:
                pass

    async def send_http(self, writer: asyncio.StreamWriter, code: int, status: str, ctype: str, body: bytes, cache: str = "no-cache", accept_ranges: bool = False):
        ar = "Accept-Ranges: bytes\r\n" if accept_ranges else ""
        head = (
            f"HTTP/1.1 {code} {status}\r\n"
            f"Content-Type: {ctype}\r\n"
            f"Content-Length: {len(body)}\r\n"
            f"{ar}"
            f"Cache-Control: {cache}\r\n"
            "Access-Control-Allow-Origin: *\r\n"
            "Connection: close\r\n\r\n"
        ).encode("utf-8")
        writer.write(head + body)
        await writer.drain()


async def main():
    srv = GameServer()
    server = await asyncio.start_server(srv.handle_http, HOST, PORT)
    lan = get_lan_ip()
    print("=" * 56)
    print("  GAON MILITIA - Multiplayer Arena Server")
    print("=" * 56)
    print(f"  Local PC URL   : http://localhost:{PORT}")
    print(f"  Phone / Wi-Fi  : http://{lan}:{PORT}")
    print("  WebSocket      : ws://<host>:" + str(PORT) + "/ws")
    print("  Press Ctrl+C to stop.")
    print("=" * 56)
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nServer stopped.")
