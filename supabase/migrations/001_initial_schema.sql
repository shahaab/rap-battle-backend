-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Custom types
CREATE TYPE battle_status AS ENUM ('pending', 'generating', 'completed', 'failed');
CREATE TYPE rap_genre AS ENUM ('hip-hop', 'drill', 'old-school', 'trap', 'battle-rap', 'freestyle');

-- Battles table
CREATE TABLE public.battles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    contestant_name VARCHAR(100) NOT NULL CHECK (length(trim(contestant_name)) > 0),
    opponent_name VARCHAR(100) NOT NULL DEFAULT 'AI Challenger',
    rounds INTEGER NOT NULL DEFAULT 3 CHECK (rounds BETWEEN 1 AND 5),
    genre rap_genre NOT NULL DEFAULT 'hip-hop',
    status battle_status NOT NULL DEFAULT 'pending',
    progress INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    completed_at TIMESTAMPTZ,
    CONSTRAINT valid_completion CHECK (
        (status = 'completed' AND completed_at IS NOT NULL) OR
        (status != 'completed' AND completed_at IS NULL)
    )
);

-- Battle rounds table
CREATE TABLE public.battle_rounds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    battle_id UUID NOT NULL REFERENCES public.battles(id) ON DELETE CASCADE,
    round_number INTEGER NOT NULL CHECK (round_number > 0),
    contestant_lyrics TEXT NOT NULL CHECK (length(trim(contestant_lyrics)) > 0),
    contestant_music_url TEXT NOT NULL CHECK (contestant_music_url ~ '^https?://'),
    opponent_lyrics TEXT NOT NULL CHECK (length(trim(opponent_lyrics)) > 0),
    opponent_music_url TEXT NOT NULL CHECK (opponent_music_url ~ '^https?://'),
    generated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    generation_time_ms INTEGER CHECK (generation_time_ms > 0),
    UNIQUE(battle_id, round_number)
);

-- Performance indexes
CREATE INDEX idx_battles_created_at ON public.battles(created_at DESC);
CREATE INDEX idx_battles_status ON public.battles(status) WHERE status IN ('pending', 'generating');
CREATE INDEX idx_battles_completed ON public.battles(completed_at DESC) WHERE status = 'completed';
CREATE INDEX idx_battle_rounds_battle_id ON public.battle_rounds(battle_id, round_number);

-- Row Level Security
ALTER TABLE public.battles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.battle_rounds ENABLE ROW LEVEL SECURITY;

-- Policies (open for demo - restrict in production)
CREATE POLICY "Allow all operations on battles" ON public.battles FOR ALL USING (true);
CREATE POLICY "Allow all operations on battle_rounds" ON public.battle_rounds FOR ALL USING (true);

-- Trigger function to update progress
CREATE OR REPLACE FUNCTION update_battle_progress()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE public.battles 
    SET progress = LEAST(100, (
        SELECT COUNT(*) * 100 / battles.rounds
        FROM public.battle_rounds 
        WHERE battle_id = NEW.battle_id
    ))
    WHERE id = NEW.battle_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger on round completion
CREATE TRIGGER trigger_update_battle_progress
    AFTER INSERT ON public.battle_rounds
    FOR EACH ROW
    EXECUTE FUNCTION update_battle_progress();

-- Helper function for battle completion
CREATE OR REPLACE FUNCTION complete_battle_if_ready()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if all rounds are complete
    IF (SELECT COUNT(*) FROM public.battle_rounds WHERE battle_id = NEW.battle_id) >= 
       (SELECT rounds FROM public.battles WHERE id = NEW.battle_id) THEN
        
        UPDATE public.battles 
        SET 
            status = 'completed',
            progress = 100,
            completed_at = timezone('utc', now())
        WHERE id = NEW.battle_id AND status != 'completed';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for auto-completion
CREATE TRIGGER trigger_complete_battle
    AFTER INSERT ON public.battle_rounds
    FOR EACH ROW
    EXECUTE FUNCTION complete_battle_if_ready();

-- Function to mark battle as failed
CREATE OR REPLACE FUNCTION mark_battle_failed(battle_id_param UUID, error_msg TEXT)
RETURNS void AS $$
BEGIN
    UPDATE public.battles 
    SET 
        status = 'failed',
        error_message = error_msg
    WHERE id = battle_id_param;
END;
$$ LANGUAGE plpgsql;