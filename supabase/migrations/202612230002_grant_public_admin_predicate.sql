-- Public SELECT policies call is_admin() so anonymous visitors can see
-- approved/public records without a permission error. The function only returns
-- whether auth.uid() belongs to an admin profile; anonymous callers receive false.
grant execute on function public.is_admin() to anon, authenticated;
