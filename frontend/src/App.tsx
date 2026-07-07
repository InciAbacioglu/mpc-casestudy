import { useState, useEffect } from "react";
import {
  getProducts,
  getReservations,
  reserveProduct,
  checkoutReservation,
} from "./api";
import type { Product, Reservation } from "./api";

function formatPrice(kurus: number) {
  return "₺" + (kurus / 100).toFixed(2);
}
function pad(n: number) {
  return n < 10 ? "0" + n : "" + n;
}
function countdown(expiresAt: string, now: number) {
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return "00:00";
  const s = Math.floor(ms / 1000);
  return pad(Math.floor(s / 60)) + ":" + pad(s % 60);
}

export default function App() {
  const [userId, setUserId] = useState("inci");
  const [products, setProducts] = useState<Product[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [message, setMessage] = useState<{
    text: string;
    type: "ok" | "err";
  } | null>(null);
  const [now, setNow] = useState(Date.now());

  async function refresh() {
    try {
      setProducts(await getProducts());
      if (userId) setReservations(await getReservations(userId));
    } catch (e: any) {
      setMessage({ text: e.message, type: "err" });
    }
  }

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [userId]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  async function handleReserve(productId: string) {
    try {
      await reserveProduct(productId, userId);
      setMessage({
        text: "Reserved — check out before the timer runs out",
        type: "ok",
      });
      await refresh();
    } catch (e: any) {
      setMessage({ text: e.message, type: "err" });
    }
  }

  async function handleCheckout(reservationId: string) {
    try {
      await checkoutReservation(reservationId, userId);
      setMessage({ text: "Order confirmed — the item is yours", type: "ok" });
      await refresh();
    } catch (e: any) {
      setMessage({ text: e.message, type: "err" });
    }
  }

  const activeReservations = reservations.filter((r) => r.status === "ACTIVE");

  return (
    <div className="app">
      <header className="masthead">
        <div className="mark">
          LIMITED<span>DROP</span>
        </div>
        <div className="who">
          <label>Signed in as</label>
          <input value={userId} onChange={(e) => setUserId(e.target.value)} />
        </div>
      </header>

      <div className="ticker">
        Limited release · a reservation holds your item for 2 minutes · first
        come, first served
      </div>

      {message && (
        <div className={`flash flash--${message.type}`}>{message.text}</div>
      )}

      <section>
        <h2 className="eyebrow">The Drop</h2>
        <div className="list">
          {products.map((p) => {
            const soldOut = p.availableStock === 0;
            return (
              <div key={p.id} className={`row${soldOut ? " row--out" : ""}`}>
                <div className="row__info">
                  <h3>{p.name}</h3>
                  <div className="stock">
                    <b>{pad(p.availableStock)}</b> / {pad(p.totalStock)} left
                    <span className="bar">
                      <i
                        style={{
                          width: `${(p.availableStock / p.totalStock) * 100}%`,
                        }}
                      />
                    </span>
                  </div>
                </div>
                <div className="row__buy">
                  <span className="price">{formatPrice(p.price)}</span>
                  {soldOut ? (
                    <span className="soldout">Sold out</span>
                  ) : (
                    <button className="btn" onClick={() => handleReserve(p.id)}>
                      Reserve
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="eyebrow">Your holds</h2>
        {activeReservations.length === 0 ? (
          <p className="empty">No active reservations.</p>
        ) : (
          <div className="list">
            {activeReservations.map((r) => {
              const product = products.find((p) => p.id === r.productId);
              return (
                <div key={r.id} className="row">
                  <div className="row__info">
                    <h3>{product?.name ?? "Item"}</h3>
                    <div className="stock">Hold expires in</div>
                  </div>
                  <div className="row__buy">
                    <span className="timer">{countdown(r.expiresAt, now)}</span>
                    <button
                      className="btn btn--solid"
                      onClick={() => handleCheckout(r.id)}
                    >
                      Checkout
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <footer className="foot">Built with NestJS · React · PostgreSQL</footer>
    </div>
  );
}
