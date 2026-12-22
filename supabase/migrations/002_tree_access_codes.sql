alter table public.trees
    add column if not exists public_access_code_hash text,
    add column if not exists public_access_code_encrypted text,
    add column if not exists public_access_code_iv text,
    add column if not exists private_access_code_hash text,
    add column if not exists private_access_code_encrypted text,
    add column if not exists private_access_code_iv text,
    add column if not exists wrapped_tree_key text,
    add column if not exists public_wrap_salt text,
    add column if not exists public_wrap_iv text;

create unique index if not exists idx_trees_public_access_code_hash
    on public.trees(public_access_code_hash)
    where public_access_code_hash is not null;

create unique index if not exists idx_trees_private_access_code_hash
    on public.trees(private_access_code_hash)
    where private_access_code_hash is not null;
