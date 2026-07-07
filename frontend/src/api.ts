const API = import.meta.env.VITE_API_URL || "http://localhost:3000";
export interface Product {
  id: string;
  name: string;
  price: number;
  totalStock: number;
  availableStock: number;
}

export interface Reservation {
  id: string;
  productId: string;
  userId: string;
  status: "ACTIVE" | "CHECKED_OUT" | "EXPIRED";
  expiresAt: string;
  createdAt: string;
}

// Hata olursa backend'in mesajını fırlatır
async function handle(res: Response) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || "Bir hata oluştu");
  }
  return res.json();
}

export const getProducts = (): Promise<Product[]> =>
  fetch(`${API}/products`).then(handle);

export const getReservations = (userId: string): Promise<Reservation[]> =>
  fetch(`${API}/reservations?userId=${encodeURIComponent(userId)}`).then(
    handle,
  );

export const reserveProduct = (
  productId: string,
  userId: string,
): Promise<Reservation> =>
  fetch(`${API}/reservations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId, userId }),
  }).then(handle);

export const checkoutReservation = (reservationId: string, userId: string) =>
  fetch(`${API}/reservations/${reservationId}/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }),
  }).then(handle);
