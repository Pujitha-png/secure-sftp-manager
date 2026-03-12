import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "Secure SFTP Manager",
  description: "A secure, browser-based SFTP file manager built with Next.js."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
