import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import AuthProvider from "@/components/providers/AuthProvider";
import RouteProgress from "@/components/layout/RouteProgress";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import RevealObserver from "@/components/motion/RevealObserver";

const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-sans", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono", display: "swap" });
// The optical-size axis matters: without it large headings render at the text cut, visibly wider.
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], axes: ["opsz"], variable: "--font-bricolage", display: "swap" });
const playfair = Playfair_Display({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-playfair", display: "swap" });

export const metadata: Metadata = {
  title: { default: "DSARunway — Your Smart DSA Learning Companion", template: "%s · DSARunway" },
  description: "An agentic AI tutor for Data Structures & Algorithms — Socratic tutoring, live visualizations, an in-browser compiler, and curriculum-aware personalized learning.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0b0d" },
    { media: "(prefers-color-scheme: light)", color: "#f4f4f1" },
  ],
};

// Runs before paint so the saved theme applies without a night→day flash.
// data-js marks that scripts run: CSS only hides scroll-reveal content when it will be revealed.
const themeScript = `(function(){var d=document.documentElement;d.setAttribute('data-js','');try{var t=localStorage.getItem('dsa-theme');d.setAttribute('data-theme',t==='light'?'light':'dark')}catch(e){d.setAttribute('data-theme','dark')}})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${plexSans.variable} ${plexMono.variable} ${bricolage.variable} ${playfair.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AuthProvider>
          <ThemeProvider>
            <a className="skip" href="#main">Skip to content</a>
            <RouteProgress />
            {/* The shell is mounted once: the navbar and footer persist across routes
                (both step aside on the auth screens) and only the page fades in. */}
            <Navbar />
            <RevealObserver />
            {children}
            <Footer />
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
