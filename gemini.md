# Gemini & Agent Operating Guidelines (`gemini.md`)

## 1. Project Overview & Architecture
- **Project Name:** Argon Dragon 9 / Sovereign Storefront PWA
- **Core Stack:** Node.js (Port 5000), Python 3 (Port 5001), Nginx (Port 80), Cloudflare Tunnel (Port 20241)
- **Primary Goal:** Maintain low-latency synchronization between frontend touch interfaces, PWA workers, and secure backend microservices.

## 2. Active State & System Rules
- **Configuration Source of Truth:** `_repo/` or the active collection IDs (e.g., `4f061c81-0f25-45fe-b4dd-b7582e057462`).
- **Drift Prevention Protocol:** 
  - Every major session or architectural shift must reference this file to align active ports, active tool schemas, and environment parameters.
  - Avoid stale or assumed configurations; verify listening ports via `lsof`/`ss` when debugging server states.
- **Tone & Style:** Concise, technical, scannable, and action-oriented.

## 3. Quick Maintenance Commands
- **Check Ports:** `sudo lsof -iTCP -sTCP:LISTEN -n -P`
- **Check Python/Node:** `ps aux | grep -E 'python|node'`
