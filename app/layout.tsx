import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SHŌNEN CLASH — Твой персонаж. Твои аргументы.",
  description: "Карточная арена для двоих. 12 аниме-вселенных, 72 бойца, пять раундов и один победитель. Решаете вы.",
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
