import "./globals.css";

export const metadata = {
  title: "IdeaCapture",
  description: "IdeaCapture full-stack starter with API and UI support",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
