-- Prevent duplicate plant positions per user
CREATE UNIQUE INDEX IF NOT EXISTS plants_user_position_idx ON plants (user_id, position);
