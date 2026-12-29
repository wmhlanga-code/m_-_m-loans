import { connection } from "next/server";
import { BottomNav, Sidebar } from "@/components/nav";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // Money figures must always be live: render every page on each request.
  await connection();
  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
