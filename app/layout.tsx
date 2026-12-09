import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ServiceWorker from "@/components/pwa/ServiceWorker";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SchoolID — The Digital Operating System for Education",
    template: "%s · SchoolID",
  },
  description:
    "One platform. Every school. Every stage. Student information, learning, fees, identity, AI and communication — for nurseries to universities. By Agodi Technologies.",
  applicationName: "SchoolID",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "SchoolID" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f8fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1020" },
  ],
  width: "device-width",
  initialScale: 1,
};

// Chrome fires beforeinstallprompt during page load, which is before React has
// hydrated and attached any listener. The event cannot be replayed, so if it is
// missed the install button never appears. Catch it here, in the head, and park
// it on window for the Install button to pick up whenever it mounts.
const installInit = `
window.__schoolidInstall = { event: null };
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  window.__schoolidInstall.event = e;
  window.dispatchEvent(new Event('schoolid:installable'));
});
window.addEventListener('appinstalled', function () {
  window.__schoolidInstall.event = null;
  window.dispatchEvent(new Event('schoolid:installed'));
});
`;

const themeInit = `
try {
  var t = localStorage.getItem('schoolid-theme');
  if (t === 'dark' || (!t && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
  }
} catch (e) {}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <script dangerouslySetInnerHTML={{ __html: installInit }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
