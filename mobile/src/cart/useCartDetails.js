import { useMemo } from 'react';
import { useCatalog } from '../api/catalog';
import { buildCart } from './cartTotals';
import { useCart } from './CartProvider';

// The cart's tests with their latest server prices and totals
export function useCartDetails() {
  const cart = useCart();
  const catalog = useCatalog();
  const details = useMemo(() => buildCart(cart.ids, catalog.data?.tests ?? []), [cart.ids, catalog.data]);
  return { cart, catalog, ...details, activeOffer: catalog.data?.activeOffer ?? null };
}
