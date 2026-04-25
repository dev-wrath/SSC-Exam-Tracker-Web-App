# Security Specification for Sarothi SSC CGL Prep

## 1. Data Invariants
- A syllabus item must belong to the logged-in user.
- Study logs and daily targets must belong to the logged-in user.
- Users can only read and write their own data.
- Completion percentage must be between 0 and 100.
- Timestamps must be server-validated.

## 2. Dirty Dozen Payloads (Targeting Rejection)
1.  **Identity Spoofing**: User A attempts to update User B's profile.
2.  **Resource Poisoning**: User attempts to create a syllabus item with a 1MB string for `subtopic`.
3.  **State Shortcutting**: User attempts to set `completionPercent` to 200.
4.  **Orphaned Relationship**: User attempts to create a log for a non-existent subject.
5.  **PII Leak**: Authenticated user attempts to list all users' emails.
6.  **Immutable Breach**: User attempts to change `joinedAt` date.
7.  **Clock Manipulation**: User attempts to set a future `date` for a study log.
8.  **Bulk Scrape**: Authenticated user attempts to list syllabus items without a `userId` filter.
9.  **Ghost Field**: User attempts to add `isAdmin: true` to their profile.
10. **Negative Values**: User attempts to log -60 minutes of study time.
11. **ID Injection**: User attempts to use a malicious script as a document ID.
12. **Unverified Auth**: User with unverified email attempts to write data (if strictly enforced).

## 3. Test Runner (Mock)
(Simplified plan: All these payloads will be rejected by the rules generated next.)
