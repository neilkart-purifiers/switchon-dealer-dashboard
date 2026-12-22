import { redirect } from "next/navigation";
import Brand from "@/components/Brand";
import LoginForm from "@/components/LoginForm";
import { dealerOrNull } from "@/lib/auth";

export default async function DealerLogin() {
  if (await dealerOrNull()) redirect("/order");
  return (
    <main className="login">
      <div className="panel">
        <Brand sub="Dealer login" />
        <p className="hint">Log in with your registered mobile number and the PIN Switchon sent you. You stay logged in on this phone.</p>
        <LoginForm kind="dealer" />
      </div>
    </main>
  );
}
