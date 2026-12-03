-- Restore reset controls through the manager-checked server API only.
-- This migration changes permissions; it never invokes either reset function.
revoke execute on function public.dev_reset_all(text) from public, anon, authenticated;
revoke execute on function public.dev_reset_orders(text) from public, anon, authenticated;
grant execute on function public.dev_reset_all(text) to service_role;
grant execute on function public.dev_reset_orders(text) to service_role;
