import { bookings, type BookingOrder } from '../booking/orders';

export async function startEsimCheckout(id: string) {
  const order = await bookings<BookingOrder>('/checkout', { id, method: 'stripe' });
  if (order.kind !== 'esim' || order.id !== id) throw new Error('Unexpected checkout response.');
  if (order.status === 'confirmed') {
    window.location.assign('/account/esim?order=' + id);
    return;
  }
  if (!order.url || new URL(order.url).origin !== 'https://checkout.stripe.com')
    throw new Error('Checkout is not open. Check Plan history before trying again.');
  window.location.assign(order.url);
}
