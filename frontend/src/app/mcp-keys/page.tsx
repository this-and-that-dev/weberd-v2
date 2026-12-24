import { headers } from "next/headers";
import { AppShell } from "@/components/layout/app-shell";
import { McpKeysManager } from "@/features/mcp-keys/mcp-keys-manager";
import { requireUser } from "@/server/auth/session";
import { listUserMcpApiKeys } from "@/server/mcp/api-keys";

async function resolveRequestOrigin() {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol = headerList.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");

  if (!host) {
    return "";
  }

  return `${protocol}://${host}`;
}

export default async function McpKeysPage() {
  const user = await requireUser("/mcp-keys");
  const [initialKeys, initialOrigin] = await Promise.all([
    listUserMcpApiKeys(user.id),
    resolveRequestOrigin(),
  ]);

  return (
    <AppShell user={user}>
      <main className="flex min-h-0 flex-1 justify-center p-4 sm:p-6">
        <div className="w-full max-w-5xl">
          <McpKeysManager initialKeys={initialKeys} initialOrigin={initialOrigin} />
        </div>
      </main>
    </AppShell>
  );
}
