
# CodeSync AI

### Distributed Collaborative Coding Platform with an Intelligent AI Mentor

CodeSync AI is a full-stack collaborative coding platform that combines real-time code editing, intelligent code analysis, AI-assisted debugging, containerized Python execution, and distributed synchronization.

Unlike conventional AI coding assistants, CodeSync AI focuses on helping developers understand problems through contextual suggestions, explanations, and progressive hints rather than simply providing complete solutions.

---

## Key Features

### Intelligent Code Editor
- Monaco Editor integration
- Python syntax highlighting
- Real-time diagnostics
- Configurable editor themes and font sizes
- Integrated execution terminal

### Real-Time Collaboration
- Collaborative editing using Yjs CRDTs
- WebSocket-based communication
- Shared coding rooms
- Remote cursor tracking within a realtime server
- Owner, editor, and viewer permissions

### AI Mentor
- Context-aware debugging
- Progressive coding hints
- Code explanations
- Optimization suggestions
- Time and space complexity analysis
- Code quality reviews
- Interactive AI assistance
- Local LLM integration using Ollama

### Static Code Analysis
- Python Abstract Syntax Tree analysis
- Syntax error detection
- Heuristic logical error detection
- Code quality scoring
- Complexity estimation
- Actionable recommendations

### Python Execution Engine
- Docker-based code execution
- Standard input and output support
- Execution timeout enforcement
- Memory and CPU restrictions
- Network isolation
- Runtime error reporting
- Execution-aware AI debugging

### Distributed Architecture
- Multiple realtime server instances
- Redis Pub/Sub synchronization
- Redis Streams event storage
- Automatic Redis reconnection
- Failed update retry queues
- Periodic missed-event recovery
- PostgreSQL snapshot persistence
- Optimistic snapshot concurrency control
- Best-effort graceful shutdown

### Authentication and Authorization
- JWT-based authentication
- Argon2 password hashing
- Room-based access control
- Short-lived WebSocket authentication tickets
- Read-only viewer permissions
- Protected internal snapshot APIs

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Code Editor | Monaco Editor |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| ORM | SQLAlchemy |
| Database Driver | pg8000 |
| Database Migration | Alembic |
| Realtime Server | Node.js, WebSocket |
| Collaborative Editing | Yjs, CRDT |
| Distributed Messaging | Redis Pub/Sub |
| Event Recovery | Redis Streams |
| Static Analysis | Python AST |
| Artificial Intelligence | Ollama |
| LLM | Qwen2.5-Coder 3B |
| Execution Engine | Docker |
| Authentication | JWT, Argon2 |
| Automation | PowerShell |
| Version Control | Git, GitHub |

---

## System Architecture

```mermaid
flowchart TD
    A[Browser A - React and Monaco]
    B[Browser B - React and Monaco]

    A --> API[FastAPI Backend]
    B --> API

    A <-->|WebSocket and Yjs| R1[Realtime Server A]
    B <-->|WebSocket and Yjs| R2[Realtime Server B]

    R1 <-->|Pub/Sub and Streams| Redis[(Redis)]
    R2 <-->|Pub/Sub and Streams| Redis

    R1 -->|Snapshot API| API
    R2 -->|Snapshot API| API

    API --> DB[(PostgreSQL)]
    API --> AST[Static Analysis Engine]
    API --> AI[Hybrid AI Mentor]
    API --> Docker[Docker Execution Engine]

    AI --> Ollama[Ollama]
    Ollama --> LLM[Qwen2.5-Coder 3B]

    Docker --> Python[Restricted Python Container]
```

---

## How CodeSync AI Works

### 1. Authentication

Users register or log in through the frontend.

The FastAPI backend validates credentials and issues JWT access tokens.

Authenticated users can create coding rooms and invite collaborators.

### 2. Collaborative Editing

Monaco Editor is connected to a shared Yjs document.

Yjs uses Conflict-free Replicated Data Types to merge concurrent document changes.

WebSocket connections deliver updates between clients and realtime servers.

### 3. Distributed Synchronization

Multiple realtime servers exchange document updates using Redis.

Updates are appended to Redis Streams before being published through Redis Pub/Sub.

Periodic stream recovery helps servers retrieve missed updates.

Temporary distribution failures are retained in memory for retry.

### 4. Persistent Storage

Collaborative documents are periodically saved as PostgreSQL snapshots.

Snapshots include source code and encoded Yjs document state.

Optimistic concurrency control helps prevent conflicting snapshot writes.

### 5. Intelligent Analysis

The static analysis engine examines Python source code using Abstract Syntax Trees.

It generates syntax diagnostics, heuristic suggestions, quality assessments, and complexity estimates.

### 6. AI Assistance

The hybrid AI mentor combines static analysis, source code, user questions, and execution context.

Ollama runs Qwen2.5-Coder locally to generate contextual assistance.

### 7. Code Execution

Python programs execute inside restricted Docker containers.

Execution results include standard output, errors, and execution status.

Runtime errors can be passed to the AI mentor for contextual debugging assistance.

---

## Database Design

```mermaid
erDiagram
    USERS ||--o{ ROOMS : owns
    USERS ||--o{ ROOM_MEMBERS : joins
    ROOMS ||--o{ ROOM_MEMBERS : contains
    ROOMS ||--o{ SNAPSHOTS : stores
    USERS ||--o{ SNAPSHOTS : creates
```

### Main Database Tables

| Table | Purpose |
|---|---|
| users | User accounts and authentication |
| rooms | Collaborative coding rooms |
| room_members | Room membership and permissions |
| snapshots | Persistent code and Yjs document states |
| alembic_version | Database migration tracking |

---

## Project Structure

```text
codesync-ai/
├── app/
├── backend/
│   ├── app/
│   ├── requirements.txt
│   └── .env.example
├── database/
├── docker/
├── docs/
├── execution-engine/
├── frontend/
│   ├── src/
│   ├── package.json
│   └── .env.example
├── realtime-server/
│   ├── server.js
│   ├── persistence.js
│   ├── distributed-sync.js
│   ├── redis-bridge.js
│   ├── redis-stream.js
│   ├── recovery-manager.js
│   ├── snapshot-coordinator.js
│   ├── package.json
│   └── .env.example
├── start.ps1
├── stop.ps1
├── status.ps1
├── .gitignore
└── README.md
```

---

## Installation and Setup

### Prerequisites

- Python
- Node.js and npm
- PostgreSQL
- Docker Desktop
- Ollama
- Git
- Windows PowerShell

### Clone the Repository

```bash
git clone https://github.com/kiwi0607-ui/codesync-ai.git
cd codesync-ai
```

### Backend Setup

```powershell
cd backend

python -m venv .venv

.\.venv\Scripts\python.exe -m pip install -r requirements.txt

Copy-Item .env.example .env
```

Create a PostgreSQL database named `codesync_ai`.

Configure the database credentials and authentication secrets in `backend/.env`.

Apply the project's database migrations from the configured backend environment:

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
```

### Frontend Setup

```powershell
cd ../frontend

npm install

Copy-Item .env.example .env
```

### Realtime Server Setup

```powershell
cd ../realtime-server

npm install

Copy-Item .env.example .env
```

Configure the realtime server environment.

The JWT secret, JWT algorithm, and internal API secret must match the backend configuration.

### Redis Setup

Start Docker Desktop.

For a new installation, create a persistent Redis container:

```powershell
docker run -d --name codesync-redis --restart unless-stopped -p 127.0.0.1:6379:6379 -v codesync-redis-data:/data redis:7-alpine redis-server --appendonly yes --appendfsync everysec
```

Verify Redis:

```powershell
docker exec codesync-redis redis-cli PING
```

Expected response:

```text
PONG
```

If the container already exists, start it instead of creating another container.

### Python Execution Image

```powershell
docker pull python:3.12-slim
```

### AI Model Setup

```powershell
ollama pull qwen2.5-coder:3b
```

Verify the installed model:

```powershell
ollama list
```

---

## Running the Application

Make sure PostgreSQL and Docker Desktop are running.

From the project root:

```powershell
.\start.ps1
```

The launcher starts the existing local services and opens the required application service windows.

Check service availability:

```powershell
.\status.ps1
```

### Service Endpoints

| Service | Address |
|---|---|
| Frontend A | http://localhost:5173 |
| Frontend B | http://localhost:5174 |
| FastAPI Backend | http://127.0.0.1:8000 |
| Swagger API Docs | http://127.0.0.1:8000/docs |
| Realtime Server A | ws://127.0.0.1:1234 |
| Realtime Server B | ws://127.0.0.1:1235 |
| PostgreSQL | localhost:5432 |
| Redis | localhost:6379 |
| Ollama | http://127.0.0.1:11434 |

### Shutdown

Save your work and stop the frontend processes.

Press Ctrl+C in both realtime server windows and wait for graceful shutdown before stopping FastAPI.

Run:

```powershell
.\stop.ps1
```

The shutdown helper cleans up launcher-managed service windows and process records.

Redis and PostgreSQL remain running.

---

## AI Mentor Modes

| Mode | Function |
|---|---|
| Debug | Context-aware error analysis |
| Explain | Source code explanations |
| Optimize | Performance suggestions |
| Complexity | Time and space complexity analysis |
| Hint | Progressive problem-solving guidance |
| Review | Code quality recommendations |
| Chat | Interactive programming assistance |

---

## API Overview

| Endpoint | Purpose |
|---|---|
| /docs | Interactive Swagger documentation |
| /rooms | Collaborative room management |
| /rooms/{room_id}/ws-ticket | WebSocket authentication |
| /analysis/python | Static Python analysis |
| /analysis/health | Analysis engine health |
| /execution/python | Python code execution |
| /execution/health | Execution engine health |
| /llm/assist | AI mentor assistance |
| /health | Realtime server health |
| /save-status/{room_id} | Authenticated snapshot save status |

Refer to the FastAPI Swagger documentation for request schemas, HTTP methods, and authentication requirements.

---

## Testing

The project includes tests and development checks for:

- Static code analysis
- AI assistance modes
- Runtime error handling
- Python container execution
- Redis connectivity
- Distributed document synchronization
- Bidirectional collaboration
- Late-joining clients
- Redis Stream recovery
- Snapshot concurrency control
- PostgreSQL persistence
- Frontend production builds
- JavaScript syntax validation

Final reliability and security validation is ongoing.

---

## Security Design

- Environment-based secret management
- JWT authentication
- Argon2 password hashing
- Room-level permissions
- Restricted internal APIs
- Non-root Python execution containers
- Disabled execution-container networking
- CPU and memory limits
- Execution timeout and output limits

Actual environment files must never be committed to GitHub.

---

## Current Limitations

- Python is the primary supported programming language.
- Local LLM performance depends on available hardware.
- Static analysis and AI suggestions may be incomplete or incorrect.
- Distributed retry queues are stored in memory.
- Abrupt server failures may lose updates that have not been persisted.
- Redis persistence is not equivalent to guaranteed zero-data-loss storage.
- Cross-server collaborator awareness is not fully implemented.
- Startup automation targets Windows development environments.
- Public deployment requires additional security and resource isolation.
- Docker execution is intended for controlled local development.

---

## Future Enhancements

- Multi-language code execution
- Distributed collaborator presence
- Persistent retry queues
- Redis Stream retention management
- Horizontal scaling and load balancing
- Distributed execution scheduling
- Advanced semantic code analysis
- CI/CD integration
- Production observability
- Cloud deployment

---

## Project Highlights

CodeSync AI demonstrates practical implementation of:

- Full-stack software engineering
- Distributed systems
- Conflict-free Replicated Data Types
- Event-driven architecture
- Database concurrency control
- Artificial intelligence integration
- Static program analysis
- Containerized code execution
- Authentication and authorization
- Fault recovery and service automation

---

## Project Status

Functional local-development and portfolio project.

Core features are implemented, with final integration,
reliability, and security validation ongoing.

---

## Author

Developed as a software engineering portfolio project
combining collaborative development, artificial intelligence,
and distributed system architecture.
