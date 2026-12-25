-- Un nouveau mot de passe repart de zéro (D45) : les appareils ajoutés avec l'ancien n'ouvrent
-- plus le journal. En base, pour couvrir le changement, l'oubli et tout autre chemin.
create function private.forget_journal_passkeys()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.journal_passkeys where user_id = new.id;
  return new;
end $$;

revoke execute on function private.forget_journal_passkeys() from public, anon, authenticated;

create trigger on_auth_user_new_password
  after update of encrypted_password on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password)
  execute function private.forget_journal_passkeys();
