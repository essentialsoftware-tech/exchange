create table if not exists public.trees (
    id text primary key,
    tree_ciphertext text not null,
    tree_iv text not null,
    public_ecdh_key text not null,
    public_ecdsa_key text not null,
    wrapped_owner_keys text not null,
    wrap_salt text not null,
    wrap_iv text not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.gifts (
    id text primary key,
    tree_id text not null references public.trees(id) on delete cascade,
    ephemeral_public_key text not null,
    ciphertext text not null,
    iv text not null,
    created_at timestamptz not null default now()
);

create table if not exists public.challenges (
    id text primary key,
    tree_id text not null references public.trees(id) on delete cascade,
    nonce text not null,
    expires_at bigint not null
);

create table if not exists public.sessions (
    token_hash text primary key,
    tree_id text not null references public.trees(id) on delete cascade,
    expires_at bigint not null
);

create index if not exists idx_gifts_tree_id on public.gifts(tree_id);
create index if not exists idx_challenges_tree_id on public.challenges(tree_id);
create index if not exists idx_sessions_tree_id on public.sessions(tree_id);

alter table public.trees enable row level security;
alter table public.gifts enable row level security;
alter table public.challenges enable row level security;
alter table public.sessions enable row level security;
