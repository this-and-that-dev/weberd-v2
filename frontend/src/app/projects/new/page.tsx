import { AppShell } from "@/components/layout/app-shell";
import { NewProjectForm } from "@/features/projects/new-project-form";
import { prisma } from "@/lib/db/prisma";
import { decryptUserPii } from "@/lib/security/user-pii-crypto.mjs";
import { requireUser } from "@/server/auth/session";

type NewProjectPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

function safeDecryptUserPii(value: string | null) {
  if (!value) {
    return "";
  }

  try {
    return decryptUserPii(value);
  } catch {
    return "";
  }
}

export default async function NewProjectPage({ searchParams }: NewProjectPageProps) {
  const [user, params] = await Promise.all([requireUser("/projects/new"), searchParams]);
  const selectableMemberRows = await prisma.user.findMany({
    where: {
      id: {
        not: user.id,
      },
    },
    orderBy: [
      {
        name: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
    select: {
      id: true,
      name: true,
      emailEncrypted: true,
    },
  });
  const selectableMembers = selectableMemberRows.map((member) => ({
    id: member.id,
    name: member.name,
    email: safeDecryptUserPii(member.emailEncrypted),
  }));

  return (
    <AppShell user={user}>
      <main className="flex flex-1 justify-center p-4">
        <NewProjectForm
          errorMessage={params.error}
          selectableMembers={selectableMembers}
        />
      </main>
    </AppShell>
  );
}
