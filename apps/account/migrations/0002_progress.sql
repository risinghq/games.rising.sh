CREATE TABLE "progress" ("userId" text not null references "user" ("id") on delete cascade, "game" text not null, "slot" text not null, "version" integer not null, "data" text not null, "updatedAt" integer not null, primary key ("userId", "game", "slot"));
CREATE TABLE "play" ("id" integer primary key autoincrement, "userId" text not null references "user" ("id") on delete cascade, "game" text not null, "seconds" integer not null, "result" text not null, "playedAt" integer not null);
CREATE INDEX "play_userId_idx" on "play" ("userId", "game");
