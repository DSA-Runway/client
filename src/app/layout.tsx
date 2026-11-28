import type { Metadata } from "next";
import { Inter, Bricolage_Grotesque, JetBrains_Mono, Playfair_Display } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/context/ThemeContext";
import AuthProvider from "@/components/providers/AuthProvider";
import RouteProgress from "@/components/layout/RouteProgress";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });
const playfair = Playfair_Display({ subsets: ["latin"], weight: ["700"], variable: "--font-playfair", display: "swap" });

export const metadata: Metadata = {
  title: "DSARunway — Your Smart DSA Learning Companion",
  description: "An agentic AI tutor for Data Structures & Algorithms — Socratic tutoring, live visualizations, an in-browser compiler, and curriculum-aware personalized learning.",
};

// Runs before paint so the saved theme applies without a dark→light flash.
// data-js marks that scripts run: CSS only hides scroll-reveal content when it will be revealed.
const themeScript = `(function(){var d=document.documentElement;d.setAttribute('data-js','');try{var t=localStorage.getItem('dsa-theme');d.setAttribute('data-theme',t==='light'?'light':'dark')}catch(e){d.setAttribute('data-theme','dark')}})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${inter.variable} ${bricolage.variable} ${jetbrains.variable} ${playfair.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <AuthProvider>
          <ThemeProvider>
            <RouteProgress />
            {children}
          </ThemeProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
