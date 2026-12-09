-- Distinguish AI Wars games from standard multiplayer
ALTER TABLE games ADD COLUMN game_mode TEXT NOT NULL DEFAULT 'standard'
  CHECK (game_mode IN ('standard', 'ai_wars'));

-- Store LLM config on AI Wars players (null for human players)
ALTER TABLE game_players ADD COLUMN llm_config JSONB DEFAULT NULL;

-- LLM reasoning logs for spectator UI
CREATE TABLE llm_turn_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  quarter_number INTEGER NOT NULL,
  player_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  prompt_tokens INTEGER,
  completion_tokens INTEGER,
  latency_ms INTEGER,
  reasoning TEXT,
  raw_response TEXT,
  policies_chosen JSONB,
  fallback_used BOOLEAN DEFAULT false,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_llm_turn_logs_game ON llm_turn_logs(game_id, quarter_number);
ALTER PUBLICATION supabase_realtime ADD TABLE llm_turn_logs;
