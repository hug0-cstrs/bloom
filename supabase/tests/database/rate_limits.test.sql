-- Limites d'essais en base (D37) : fenêtre, clés séparées, entrées refusées, table fermée.
begin;
create extension if not exists pgtap with schema extensions;
select * from no_plan();

set local role anon;

select is(public.allow_attempt(repeat('a', 64), 2), true, '1er essai permis');
select is(public.allow_attempt(repeat('a', 64), 2), true, '2e essai permis');
select is(public.allow_attempt(repeat('a', 64), 2), false, 'au-delà du maximum : refusé');
select is(public.allow_attempt(repeat('b', 64), 2), true, 'une autre clé a son propre compteur');

select throws_ok($q$select public.allow_attempt('sign-in:1.2.3.4', 5)$q$, '22023',
  'invalid rate limit key', 'une clé en clair est refusée : seulement des empreintes');
select throws_ok($q$select public.allow_attempt(repeat('c', 64), 0)$q$, '22023',
  'invalid rate limit maximum', 'un maximum nul est refusé');
select throws_ok($q$select public.allow_attempt(repeat('c', 64), 1000)$q$, '22023',
  'invalid rate limit maximum', 'un maximum démesuré est refusé');

select throws_ok($q$select count(*) from private.rate_limits$q$, '42501', null,
  'la table des compteurs reste inaccessible par l''API');

reset role;

-- Fenêtre glissante : des essais vieux de plus de 15 minutes ne comptent plus.
update private.rate_limits set attempted_at = now() - interval '16 minutes'
  where key_hash = repeat('a', 64);
set local role anon;
select is(public.allow_attempt(repeat('a', 64), 2), true, 'libéré après un quart d''heure');
reset role;

-- Plafond : table pleine, la fonction laisse passer sans rien écrire.
insert into private.rate_limits (key_hash)
  select lpad(to_hex(g), 64, '0') from generate_series(1, 50000) g;
set local role anon;
select is(public.allow_attempt(repeat('d', 64), 1), null::boolean,
  'table pleine : la base ne tranche pas, le serveur applique son frein');
reset role;
select is((select count(*) from private.rate_limits where key_hash = repeat('d', 64)), 0::bigint,
  'table pleine : rien n''est ajouté');


-- Des lignes expirées ne comptent pas dans le plafond : purgées, la place revient.
update private.rate_limits set attempted_at = now() - interval '16 minutes';
set local role anon;
select is(public.allow_attempt(repeat('e', 64), 1), true, 'lignes expirées purgées : la base tranche de nouveau');
reset role;

select * from finish();
rollback;
