import { redirect } from "next/navigation";
import Brand from "@/components/Brand";
import LoginForm from "@/components/LoginForm";
import { adminOrNull } from "@/lib/auth";

export default async function AdminLogin() {
  if (await adminOrNull()) redirect("/admin");
  return (
    <main className="login">
      <div className="panel">
        <Brand sub="Admin login" />
        <p className="hint">For the owner only.</p>
        <LoginForm kind="admin" />
      </div>
    </main>
  );
}
