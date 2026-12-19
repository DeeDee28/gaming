import type { Metadata } from "next";
import { allCards, universes } from '../data/universes';
import "./globals.css";

export const metadata: Metadata = {
  title: "SHŌNEN CLASH — Твой персонаж. Твои аргументы.",
  description: `Карточная арена для двоих. ${universes.length} аниме-вселенных, ${allCards.length} бойцов и четыре режима.`,
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className="antialiased">{children}</body>
    </html>
  );
}
