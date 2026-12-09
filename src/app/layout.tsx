import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MockAPI Studio — Crie endpoints JSON fake em segundos",
  description:
    "Ferramenta web de Mock API com URLs instantâneas, delay simulado, templates dinâmicos, testador integrado e logs de requisições.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark">
      <body className="antialiased bg-zinc-950 text-zinc-100 font-sans">
        {children}
      </body>
    </html>
  );
}
