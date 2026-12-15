import type { Metadata } from "next";
import { Header } from "@/components/Header";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Video Assistant",
  description: "Turn a meeting recording or YouTube video into a summary, action items, and a chat you can question.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main className="mx-auto max-w-[1240px] px-5 pb-24 sm:px-8">{children}</main>
      </body>
    </html>
  );
}
