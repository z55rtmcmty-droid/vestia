import "./globals.css";
export const metadata = { title: "VESTIA", description: "Your Wardrobe. Your Style. Your Rules." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="es"><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Manrope:wght@200;300;400;600&display=swap" /></head><body>{children}</body></html>;
}
