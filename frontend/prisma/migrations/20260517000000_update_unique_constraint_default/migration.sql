UPDATE "ProjectConstraintNamingRule"
SET "format" = 'UK_${TABLE}'
WHERE "type" = 'UNIQUE'
  AND "prefix" = 'UK'
  AND "separator" = '_'
  AND "format" = 'UK_${TABLE}_${COLUMNS}';
