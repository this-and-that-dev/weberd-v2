import { LoginPageContent } from "@/features/auth/login-page-content";

type RootPageProps = {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
    passwordChanged?: string;
  }>;
};

export default function Home({ searchParams }: RootPageProps) {
  return <LoginPageContent defaultCallbackUrl="/projects" searchParams={searchParams} />;
}
