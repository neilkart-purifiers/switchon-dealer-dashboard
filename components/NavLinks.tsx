"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavLinks({ links, logout }: { links: [href: string, label: string][]; logout: string }) {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Main">
      {links.map(([href, label]) => {
        const on = href === path || (href !== "/admin" && path.startsWith(href + "/"));
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined}>
            {label}
          </Link>
        );
      })}
      <form action={logout} method="post">
        <button>Log out</button>
      </form>
    </nav>
  );
}
