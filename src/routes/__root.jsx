import { HeadContent, Outlet, Scripts, createRootRoute } from "@tanstack/react-router";
import { DefaultCatchBoundary } from "@/components/DefaultCatchBoundary";
import { NotFound } from "@/components/NotFound";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/lib/AuthContext";
import { ThemeProvider } from "@/lib/theme";
import { PrefsProvider } from "@/lib/prefs";
import { PlayerProvider } from "@/lib/player";
import appCss from "@/index.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Sakina — Quran, Prayer & Hadith" },
      {
        name: "description",
        content:
          "Sakina is a calm, distraction-free companion for the Quran, prayer times and authentic hadith.",
      },
      { name: "theme-color", content: "#faf8f5" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Amiri:wght@400;700&family=Amiri+Quran&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600&display=swap",
      },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  errorComponent: DefaultCatchBoundary,
  notFoundComponent: () => <NotFound />,
  shellComponent: RootDocument,
  component: RootComponent,
});

function RootComponent() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <PrefsProvider>
          <PlayerProvider>
            <Outlet />
            <Toaster />
          </PlayerProvider>
        </PrefsProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}

const PREPAINT_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem("sakina.theme");if(!t&&matchMedia("(prefers-color-scheme: dark)").matches)t="dark";if(t==="dark"||t==="amoled"||t==="light"){d.setAttribute("data-theme",t);d.classList.toggle("dark",t!=="light");d.style.colorScheme=t==="light"?"light":"dark";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="amoled"?"#000000":t==="dark"?"#0e1514":"#faf8f5");}var p=JSON.parse(localStorage.getItem("sakina.prefs")||"{}");var l=p.language==="en"?"en":"ar";d.lang=l;d.dir=l==="ar"?"rtl":"ltr";}catch(e){}})();`;

function RootDocument({ children }) {
  return (
    <html lang="ar" dir="rtl" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREPAINT_SCRIPT }} />
        <HeadContent />
      </head>
      <body data-react-root="true">
        {children}
        <Scripts />
      </body>
    </html>
  );
}