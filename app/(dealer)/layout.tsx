import Brand from "@/components/Brand";

export default function DealerLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="top">
        <div className="row">
          <Brand sub="Enter quantities with + and −. Scheme rates apply automatically. Then send the order on WhatsApp." />
        </div>
      </header>
      {children}
    </>
  );
}
