import Brand from "@/components/Brand";
import NavLinks from "@/components/NavLinks";
import { requireDealerPage } from "@/lib/auth";

export default async function DealerLayout({ children }: { children: React.ReactNode }) {
  const d = await requireDealerPage();
  return (
    <>
      <header className="top">
        <div className="row">
          <Brand sub={<>{d.name}{d.city ? " · " + d.city : ""}</>} />
          <NavLinks links={[["/order", "New order"], ["/orders", "My orders"]]} logout="/api/auth/logout" />
        </div>
      </header>
      {children}
    </>
  );
}
