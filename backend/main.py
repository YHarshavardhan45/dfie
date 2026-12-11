from __future__ import annotations

import json
import ipaddress
import os
import re
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator
from urllib.parse import urlparse

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "dfie.sqlite3"
SAMPLE_PATH = BASE_DIR / "sample_data.json"

app = FastAPI(title="DFIE Investigation API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip()
        for origin in os.getenv(
            "DFIE_CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173",
        ).split(",")
        if origin.strip()
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@contextmanager
def connect() -> Iterator[sqlite3.Connection]:
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


def seed_database() -> None:
    sample = json.loads(SAMPLE_PATH.read_text(encoding="utf-8"))
    with connect() as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS investigations (
                id TEXT PRIMARY KEY, title TEXT NOT NULL, query TEXT NOT NULL,
                status TEXT NOT NULL, created_at TEXT NOT NULL,
                sources_count INTEGER NOT NULL, claims_count INTEGER NOT NULL,
                summary TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sources (
                id TEXT PRIMARY KEY, title TEXT NOT NULL, domain TEXT NOT NULL,
                url TEXT NOT NULL, type TEXT NOT NULL, date TEXT NOT NULL,
                reliability TEXT NOT NULL, claims TEXT NOT NULL,
                investigation_id TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS patterns (
                id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL,
                severity TEXT NOT NULL, evidence_count INTEGER NOT NULL,
                investigation_id TEXT NOT NULL
            );
            """
        )
        if db.execute("SELECT COUNT(*) FROM investigations").fetchone()[0] == 0:
            for table, rows in sample.items():
                columns = list(rows[0].keys())
                placeholders = ", ".join("?" for _ in columns)
                sql = f"INSERT INTO {table} ({', '.join(columns)}) VALUES ({placeholders})"
                for row in rows:
                    values = [json.dumps(row[col]) if isinstance(row[col], list) else row[col] for col in columns]
                    db.execute(sql, values)


@app.on_event("startup")
def startup() -> None:
    seed_database()


def rows_as_dicts(db: sqlite3.Connection, query: str, values: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
    return [dict(row) for row in db.execute(query, values).fetchall()]


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "analysis_mode": "local_demo"}


@app.get("/api/dashboard")
def dashboard() -> dict[str, Any]:
    with connect() as db:
        investigations = rows_as_dicts(db, "SELECT * FROM investigations ORDER BY created_at DESC")
        sources = rows_as_dicts(db, "SELECT * FROM sources ORDER BY date DESC")
        patterns = rows_as_dicts(db, "SELECT * FROM patterns ORDER BY id")
    for source in sources:
        source["claims"] = json.loads(source["claims"])
    return {
        "investigations": investigations,
        "sources": sources,
        "patterns": patterns,
        "stats": {
            "investigations": len(investigations),
            "sources": len(sources),
            "accounts": 0,
            "websites": len({source["domain"] for source in sources}),
            "claims": sum(len(source["claims"]) for source in sources),
            "patterns": len(patterns),
        },
    }


@app.get("/api/evidence")
def evidence() -> list[dict[str, Any]]:
    with connect() as db:
        sources = rows_as_dicts(db, "SELECT * FROM sources ORDER BY date DESC")
    result = []
    for source in sources:
        claims = json.loads(source["claims"])
        for index, claim in enumerate(claims, 1):
            result.append({
                "id": f"EV-{source['id']}-{index:02d}",
                "source_url": source["url"],
                "source_type": source["type"],
                "related_claim": claim,
                "connection": f"Published by {source['domain']}",
                "confidence": "Unassessed",
                "date_collected": source["date"],
                "title": source["title"],
                "reliability": source["reliability"],
                "investigation_id": source["investigation_id"],
            })
    return result


class AnalysisRequest(BaseModel):
    query: str = Field(min_length=2, max_length=500)


def valid_public_url(value: str) -> bool:
    try:
        parsed = urlparse(value)
        hostname = (parsed.hostname or "").lower().rstrip(".")
        if (
            parsed.scheme not in {"http", "https"}
            or not hostname
            or parsed.username is not None
            or parsed.password is not None
        ):
            return False
        try:
            return ipaddress.ip_address(hostname).is_global
        except ValueError:
            return (
                "." in hostname
                and hostname != "localhost"
                and not hostname.endswith((".localhost", ".local"))
            )
    except ValueError:
        return False


@app.post("/api/analyze")
def analyze(payload: AnalysisRequest) -> dict[str, Any]:
    query = payload.query.strip()
    if not query:
        raise HTTPException(status_code=422, detail="Enter a URL, claim, or keyword to analyze.")
    is_url = bool(re.match(r"^https?://", query, re.IGNORECASE))
    if is_url and not valid_public_url(query):
        raise HTTPException(status_code=422, detail="Enter a valid public HTTP or HTTPS URL.")

    with connect() as db:
        sources = rows_as_dicts(db, "SELECT * FROM sources ORDER BY date DESC")
        patterns = rows_as_dicts(db, "SELECT * FROM patterns ORDER BY id")
        investigations = rows_as_dicts(db, "SELECT * FROM investigations ORDER BY created_at DESC")

    terms = {term for term in re.findall(r"[a-z0-9]{4,}", query.lower())}
    matching_sources = []
    seen_urls: set[str] = set()
    for source in sources:
        text = f"{source['title']} {source['domain']} {source['url']} {source['claims']}".lower()
        if is_url and urlparse(query).hostname and urlparse(query).hostname.lower() == source["domain"].lower():
            matched = True
        elif not is_url and terms and any(term in text for term in terms):
            matched = True
        else:
            matched = False
        if matched and source["url"] not in seen_urls:
            matching_sources.append(source)
            seen_urls.add(source["url"])

    investigation_id = f"inv-{uuid.uuid4().hex[:8]}"
    created_at = datetime.now(timezone.utc).isoformat()
    recorded_sources: list[dict[str, Any]] = []
    with connect() as db:
        for source in matching_sources[:8]:
            copied = {**source, "id": f"src-{uuid.uuid4().hex[:10]}", "investigation_id": investigation_id}
            db.execute(
                "INSERT INTO sources VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    copied["id"], copied["title"], copied["domain"], copied["url"], copied["type"],
                    copied["date"], copied["reliability"], copied["claims"], investigation_id,
                ),
            )
            copied["claims"] = json.loads(copied["claims"])
            recorded_sources.append(copied)
        if is_url and not matching_sources:
            hostname = urlparse(query).hostname or "unknown-domain"
            submitted = {
                "id": f"src-{uuid.uuid4().hex[:10]}",
                "title": f"Public URL submitted for manual review",
                "domain": hostname,
                "url": query,
                "type": "Submitted URL",
                "date": datetime.now(timezone.utc).date().isoformat(),
                "reliability": "Unverified",
                "claims": [],
                "investigation_id": investigation_id,
            }
            db.execute(
                "INSERT INTO sources VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    submitted["id"], submitted["title"], submitted["domain"], submitted["url"],
                    submitted["type"], submitted["date"], submitted["reliability"], "[]", investigation_id,
                ),
            )
            recorded_sources.append(submitted)
        claim_count = sum(len(source["claims"]) for source in recorded_sources)
        saved_title = f"Review: {query[:64]}"
        db.execute(
            "INSERT INTO investigations VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (
                investigation_id, saved_title, query, "Review required", created_at,
                len(recorded_sources), claim_count,
                "Local sample-corpus comparison. External pages were not fetched or independently verified.",
            ),
        )
        matched_investigation_ids = {source["investigation_id"] for source in matching_sources}
        matched_patterns = []
        seen_pattern_text: set[tuple[str, str]] = set()
        for pattern in patterns:
            pattern_key = (pattern["title"], pattern["description"])
            if (
                pattern["investigation_id"] in matched_investigation_ids
                and pattern_key not in seen_pattern_text
                and len(matched_patterns) < 3
            ):
                matched_patterns.append(pattern)
                seen_pattern_text.add(pattern_key)
        for pattern in matched_patterns:
            db.execute(
                "INSERT INTO patterns VALUES (?, ?, ?, ?, ?, ?)",
                (
                    f"pat-{uuid.uuid4().hex[:10]}", pattern["title"], pattern["description"],
                    pattern["severity"], pattern["evidence_count"], investigation_id,
                ),
            )
        patterns_for_result = [
            {**pattern, "investigation_id": investigation_id} for pattern in matched_patterns
        ]

    result = {
        "id": investigation_id,
        "title": f"Review: {query[:64]}",
        "query": query,
        "created_at": created_at,
        "status": "Review required",
        "summary": (
            "This local demonstration matched the query against its bundled sample corpus. "
            "No external pages were fetched or independently verified."
        ),
        "sources": recorded_sources,
        "patterns": patterns_for_result,
        "related_investigations": [
            item for item in investigations
            if any(source["investigation_id"] == item["id"] for source in matching_sources)
        ],
        "analysis_mode": "local_sample_match",
        "external_fetch_performed": False,
        "notice": (
            "URL recorded for manual review; its content was not fetched."
            if is_url
            else "Query compared with bundled sample evidence; this is not a live web search."
        ),
    }
    return result


@app.get("/api/graph")
def graph() -> dict[str, Any]:
    with connect() as db:
        sources = rows_as_dicts(db, "SELECT * FROM sources ORDER BY id")
        investigations = rows_as_dicts(db, "SELECT * FROM investigations ORDER BY id")
    nodes: list[dict[str, Any]] = []
    edges: list[dict[str, Any]] = []

    def compact(label: str, limit: int = 34) -> str:
        return label if len(label) <= limit else f"{label[:limit - 1].rstrip()}…"

    for investigation in investigations:
        nodes.append({
            "data": {"id": investigation["id"], "label": compact(investigation["title"], 28), "kind": "investigation"}
        })
    for source in sources:
        domain_id = f"domain-{source['domain']}"
        if not any(node["data"]["id"] == domain_id for node in nodes):
            nodes.append({"data": {"id": domain_id, "label": source["domain"], "kind": "domain"}})
        nodes.append({
            "data": {
                "id": source["id"], "label": compact(source["title"]), "kind": "source",
                "url": source["url"], "reliability": source["reliability"],
            }
        })
        claims = json.loads(source["claims"])
        if claims:
            claim_id = f"claim-{source['id']}"
            nodes.append({
                "data": {"id": claim_id, "label": compact(claims[0]), "kind": "claim"}
            })
            edges.append({"data": {"source": source["id"], "target": claim_id, "label": "references"}})
        edges.extend([
            {"data": {"source": domain_id, "target": source["id"], "label": "publishes"}},
            {"data": {"source": source["investigation_id"], "target": source["id"], "label": "includes"}},
        ])
    return {"nodes": nodes, "edges": edges}
