import { redirect } from "next/navigation";

type FolderPageProps = {
  params: Promise<{
    projectId: string;
    folderId: string;
  }>;
};

export default async function FolderPage({ params }: FolderPageProps) {
  const { projectId, folderId } = await params;

  redirect(`/projects/${projectId}?folderId=${folderId}`);
}
