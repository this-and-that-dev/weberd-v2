import { LoginPageContent } from "@/features/auth/login-page-content";

type LoginPageProps = {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
    passwordChanged?: string;
    registered?: string;
    verified?: string;
    verification?: string;
  }>;
};

export default function LoginPage({ searchParams }: LoginPageProps) {
  return <LoginPageContent defaultCallbackUrl="/projects" searchParams={searchParams} />;
}
