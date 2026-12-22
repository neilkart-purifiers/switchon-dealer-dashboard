/** Switchon Services logo + LIVPURE SF ORDERS heading, as on the live dealer page. */
export default function Brand({ sub, small }: { sub?: React.ReactNode; small?: boolean }) {
  return (
    <div className={"brandrow" + (small ? " small" : "")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="logo" src="/logo.png" alt="Switchon Services logo" width={72} height={72} />
      <div>
        <p className="brand">Switchon Services</p>
        <h1>LIVPURE SF ORDERS</h1>
        {sub && <p>{sub}</p>}
      </div>
    </div>
  );
}
