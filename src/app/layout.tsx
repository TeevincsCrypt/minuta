import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const display = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["600", "700", "800"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://useminuta.netlify.app"),
  title: { default: "MINUTA — The AI Operating System for Meetings", template: "%s · MINUTA" },
  description:
    "MINUTA turns conversations into decisions, tracks commitments across meetings, and helps teams follow through on the work that matters.",
  openGraph: {
    title: "MINUTA — Meetings end. Accountability doesn’t.",
    description: "Every conversation. Every commitment. Every outcome.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f9f6fd" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0a15" },
  ],
};

// Runs before hydration:
// 1. Set the theme before paint to avoid a flash (stored choice, else OS preference).
// 2. Remove comments and whitespace-only text from <head>. Netlify's CDN injects a "hosted on Netlify"
//    comment (with surrounding newlines) there, which React reports as a hydration mismatch (error #418)
//    and answers by re-rendering the page client-side. React never renders either node type in <head>.
const themeScript = `(function(){try{var t=localStorage.getItem('minuta-theme');if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}try{var h=document.head,n=h.firstChild;while(n){var x=n.nextSibling;if(n.nodeType===8||(n.nodeType===3&&!/\\S/.test(n.nodeValue)))h.removeChild(n);n=x}}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${geistSans.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
