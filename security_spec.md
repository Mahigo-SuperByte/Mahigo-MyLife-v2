# Security Specification — Mahigo MyLife

## 1. Data Invariants
1. `players/{playerId}` contains **no PII** (no email, phone, address). Document ID must equal `request.auth.uid`.
2. Users may only create/update/delete their own `players/{playerId}` document, with strict key allowlists and bounded string/array sizes (`ownedBuildings.size() <= 12`, `inventory.size() <= 40`, `miiStoreData.size() <= 512`).
3. `users/{userId}/private/{docId}` is strictly isolated to `request.auth.uid == userId` for both reads and writes.
4. `chat_messages/{messageId}` requires `authorUid == request.auth.uid`, valid `channel` in `['plaza', 'global', 'friends']`, text length `1..240`, and server timestamp `request.time`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated write to `/players/user1`
2. Unverified email write to `/players/user1`
3. Shadow field (`isAdmin: true`) injected into `/players/user1`
4. Spoofed `uid` (`uid: 'other_uid'`) inside `/players/user1`
5. Oversized `miiStoreData` (> 512 chars) in `/players/user1`
6. Oversized `ownedBuildings` array (> 12 items) in `/players/user1`
7. Invalid hex color (`shirtColor: 'red'`) in `/players/user1`
8. Client-spoofed `updatedAt` timestamp (not `request.time`)
9. Non-owner reading `/users/otherUser/private/account`
10. Spoofed `authorUid` in `/chat_messages/msg1`
11. Empty or > 240 char text in `/chat_messages/msg1`
12. Deleting another player's `/chat_messages/msg1`
