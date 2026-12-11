CREATE TABLE IF NOT EXISTS AuthSessions (
    SessionId INTEGER PRIMARY KEY AUTOINCREMENT,
    UserId INTEGER NOT NULL,
    TokenHash TEXT NOT NULL UNIQUE,
    CreatedAt INTEGER NOT NULL,
    ExpiresAt INTEGER NOT NULL,

    FOREIGN KEY (UserId)
        REFERENCES Users(UserId)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS IX_AuthSessions_UserId
ON AuthSessions(UserId);

CREATE INDEX IF NOT EXISTS IX_AuthSessions_ExpiresAt
ON AuthSessions(ExpiresAt);