import type { Metadata } from "next";
import { LoadingOverlayProvider } from "@/components/ui/loading-overlay-provider";
import { ToastProvider } from "@/components/ui/toast-provider";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "Web ERD",
  description: "웹 기반 ERD 설계 작업공간",
  openGraph: {
    title: "Web ERD",
    description: "웹 기반 ERD 설계 작업공간",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "Web ERD" }],
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon.svg", type: "image/svg+xml", media: "(prefers-color-scheme: light)" },
      { url: "/icon-dark.svg", type: "image/svg+xml", media: "(prefers-color-scheme: dark)" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

const themeInitScript = `
const fallbackThemeMode = "light";
function resolveInitialThemeMode(settings, fallbackTheme) {
  if (settings?.themeMode === "light" || settings?.themeMode === "dark" || settings?.themeMode === "system") {
    return settings.themeMode;
  }
  if (typeof settings?.darkMode === "boolean") {
    return settings.darkMode ? "dark" : "light";
  }
  return fallbackTheme;
}
try {
  const raw = window.localStorage.getItem("weberd-user-settings");
  const parsedSettings = raw ? JSON.parse(raw) : null;
  const themeMode = resolveInitialThemeMode(parsedSettings, fallbackThemeMode);
  if (themeMode === "light" || themeMode === "dark") {
    document.documentElement.setAttribute("data-theme", themeMode);
  } else if (themeMode === "system") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", fallbackThemeMode);
  }
} catch {
  document.documentElement.setAttribute("data-theme", fallbackThemeMode);
}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <ToastProvider>
          <LoadingOverlayProvider>{children}</LoadingOverlayProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
