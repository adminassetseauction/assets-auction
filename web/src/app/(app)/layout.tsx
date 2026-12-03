import { LegalLinks } from "@/components/legal";
import { AppTabs, Header } from "@/components/shell";
import { Container } from "@/components/ui";

// The signed-in frame: header and one centred page container. Every page below renders inside <Container>.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div translate="no" className="flex min-h-screen flex-col">{/* stays in English: a machine translation could freeze or alter a live bid */}
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-s focus:bg-sheet focus:px-3 focus:py-2">Skip to content</a>
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 pb-8 pt-4 outline-none lg:pt-8">
        <Container>{children}</Container>
      </main>
      <footer className="border-t border-line pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] text-sm text-muted lg:pb-4">{/* on phones the footer makes the room under the fixed tab bar or bid bar */}<AppTabs /><Container className="grid justify-items-center gap-2 text-center"><LegalLinks copyright /></Container></footer>
    </div>
  );
}
