from __future__ import annotations

import json
from datetime import datetime
from typing import Any, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlmodel import select

from .db import get_session, init_db
from .models import ProjectRecord


class ProjectCreate(BaseModel):
    name: Optional[str] = None
    project: dict[str, Any]


class ProjectUpdate(BaseModel):
    name: Optional[str] = None
    project: dict[str, Any]


class ProjectResponse(BaseModel):
    id: str
    name: Optional[str] = None
    project: dict[str, Any]
    createdAt: str
    updatedAt: str


app = FastAPI(title="Planix Backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def _startup() -> None:
    init_db()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/projects", response_model=ProjectResponse)
def create_project(payload: ProjectCreate) -> ProjectResponse:
    now = datetime.utcnow()
    record = ProjectRecord(
        name=payload.name,
        project_json=json.dumps(payload.project),
        created_at=now,
        updated_at=now,
    )
    with get_session() as session:
        session.add(record)
        session.commit()
        session.refresh(record)

    return ProjectResponse(
        id=record.id,
        name=record.name,
        project=payload.project,
        createdAt=record.created_at.isoformat(),
        updatedAt=record.updated_at.isoformat(),
    )


@app.get("/projects/{project_id}", response_model=ProjectResponse)
def get_project(project_id: str) -> ProjectResponse:
    with get_session() as session:
        record = session.get(ProjectRecord, project_id)
        if not record:
            raise HTTPException(status_code=404, detail="Project not found")
        project = json.loads(record.project_json)
        return ProjectResponse(
            id=record.id,
            name=record.name,
            project=project,
            createdAt=record.created_at.isoformat(),
            updatedAt=record.updated_at.isoformat(),
        )


@app.put("/projects/{project_id}", response_model=ProjectResponse)
def save_project(project_id: str, payload: ProjectUpdate) -> ProjectResponse:
    with get_session() as session:
        record = session.get(ProjectRecord, project_id)
        if not record:
            raise HTTPException(status_code=404, detail="Project not found")

        record.name = payload.name
        record.project_json = json.dumps(payload.project)
        record.updated_at = datetime.utcnow()
        session.add(record)
        session.commit()
        session.refresh(record)

        return ProjectResponse(
            id=record.id,
            name=record.name,
            project=payload.project,
            createdAt=record.created_at.isoformat(),
            updatedAt=record.updated_at.isoformat(),
        )


@app.get("/projects")
def list_projects(limit: int = 25) -> list[dict[str, Any]]:
    with get_session() as session:
        records = session.exec(select(ProjectRecord).order_by(ProjectRecord.updated_at.desc()).limit(limit)).all()
        return [
            {
                "id": r.id,
                "name": r.name,
                "createdAt": r.created_at.isoformat(),
                "updatedAt": r.updated_at.isoformat(),
            }
            for r in records
        ]

