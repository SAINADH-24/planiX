import type { Project } from '@/lib/editor/types';

const DEFAULT_BASE = 'http://localhost:8000';

function getBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_BASE;
}

export interface SavedProjectResponse {
  id: string;
  name?: string | null;
  project: Project;
  createdAt: string;
  updatedAt: string;
}

export async function createProject(args: { name?: string; project: Project }): Promise<SavedProjectResponse> {
  const res = await fetch(`${getBaseUrl()}/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: args.name ?? null, project: args.project }),
  });
  if (!res.ok) throw new Error(`Create failed: ${res.status}`);
  return (await res.json()) as SavedProjectResponse;
}

export async function saveProject(args: { id: string; name?: string; project: Project }): Promise<SavedProjectResponse> {
  const res = await fetch(`${getBaseUrl()}/projects/${encodeURIComponent(args.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: args.name ?? null, project: args.project }),
  });
  if (!res.ok) throw new Error(`Save failed: ${res.status}`);
  return (await res.json()) as SavedProjectResponse;
}

export async function loadProject(id: string): Promise<SavedProjectResponse> {
  const res = await fetch(`${getBaseUrl()}/projects/${encodeURIComponent(id)}`, {
    method: 'GET',
  });
  if (!res.ok) throw new Error(`Load failed: ${res.status}`);
  return (await res.json()) as SavedProjectResponse;
}

