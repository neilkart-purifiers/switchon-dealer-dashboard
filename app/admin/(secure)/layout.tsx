import Brand from "@/components/Brand";
import NavLinks from "@/components/NavLinks";
import { requireAdminPage } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdminPage();
  return (
    <>
      <header className="top">
        <div className="row">
          <Brand sub="Admin · orders, prices, schemes and dealers. Changes reach dealers as soon as you save." />
          <NavLinks
            links={[["/admin", "Orders"], ["/admin/products", "Products & schemes"], ["/admin/dealers", "Dealers"], ["/admin/settings", "Settings"]]}
            logout="/api/auth/logout?to=admin"
          />
        </div>
      </header>
      {children}
    </>
  );
}
