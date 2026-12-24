ALTER TABLE "Relationship"
  ADD COLUMN IF NOT EXISTS "routeWaypoints" JSONB;
