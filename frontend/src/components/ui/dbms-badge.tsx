import type { DbmsType } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { dbmsBadgeTone, dbmsLabel } from "@/lib/format/domain";

export function DbmsBadge({ dbmsType }: { dbmsType: DbmsType }) {
  return <Badge tone={dbmsBadgeTone(dbmsType)}>{dbmsLabel[dbmsType]}</Badge>;
}
