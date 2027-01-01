# Super City AI backend (prototype)

This service is the cloud side of the planned NPC chat integration. It stores conversation history separately for each `playerId + npcId` pair in SQLite and keeps the provider key on the server.

## Run locally

Requires Node.js 20+.

```sh
cd backend
npm install
mkdir -p data
OPENAI_API_KEY="your-server-side-key" npm start
```

Optional environment variables:

- `PORT` — HTTP port (default: 3000)
- `DB_PATH` — SQLite database path (default: ./data/supercity.sqlite)
- `OPENAI_MODEL` — model name (default: gpt-4o-mini)

## API

- `GET /health`
- `POST /v1/chat`

Example request:

```json
{
  "playerId": "local-player-1",
  "npcId": "npc-001",
  "npcName": "Example character",
  "message": "Hello. How are you?"
}
```

The response contains `npcId` and `reply`. The same `playerId` and `npcId` must be supplied on later messages to retrieve that NPC's conversation history.

## Deployment notes

Use a host that supports a persistent disk/volume and mount it for the SQLite database. Configure `OPENAI_API_KEY` as a server-side secret in the host dashboard. Never put the key in the APK, ActionScript, or a public GitHub file.

This is a backend prototype only. It is not yet connected to the Super City SWF, and the game-side NPC tap/chat UI still needs to be implemented and tested. Before public deployment, add authentication/rate limiting and abuse monitoring. A parent/guardian may need to handle any provider account or billing setup.
