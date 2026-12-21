CREATE TABLE trees (
    id TEXT PRIMARY KEY,
    tree_ciphertext TEXT NOT NULL,
    tree_iv TEXT NOT NULL,
    public_ecdh_key TEXT NOT NULL,
    public_ecdsa_key TEXT NOT NULL,
    wrapped_owner_keys TEXT NOT NULL,
    wrap_salt TEXT NOT NULL,
    wrap_iv TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE gifts (
    id TEXT PRIMARY KEY,
    tree_id TEXT NOT NULL,
    ephemeral_public_key TEXT NOT NULL,
    ciphertext TEXT NOT NULL,
    iv TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (tree_id) REFERENCES trees(id) ON DELETE CASCADE
);

CREATE TABLE challenges (
    id TEXT PRIMARY KEY,
    tree_id TEXT NOT NULL,
    nonce TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY (tree_id) REFERENCES trees(id) ON DELETE CASCADE
);

CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    tree_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY (tree_id) REFERENCES trees(id) ON DELETE CASCADE
);

CREATE INDEX idx_gifts_tree_id ON gifts(tree_id);
CREATE INDEX idx_challenges_tree_id ON challenges(tree_id);
CREATE INDEX idx_sessions_tree_id ON sessions(tree_id);
