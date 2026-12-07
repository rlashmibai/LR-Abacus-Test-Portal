# Handling a request to delete an account

Account holders can delete their own account from Profile ("Delete my account").
These steps are for people who can't sign in. The privacy policy promises this, normally within 30 days.
For guest results, use the guest ID (like `GUEST_004`) as `THE_ID` in step 4 and skip steps 2 and 3.

1. The request arrives through the Contact page. It should give the **User ID** and an email address.
2. Reply to that email and ask them to confirm. Knowing a User ID doesn't prove the account is theirs, so check the name on the account with them.
3. In the Neon console, open the SQL Editor and find the account. Replace `THE_USER_ID`:

```sql
SELECT id, user_id, name, created_at FROM students WHERE lower(user_id) = lower('THE_USER_ID');
```

4. Check that exactly one row is the right person. Copy its `id` (like `STUD_004`) and use it in place of `THE_ID`:

```sql
DELETE FROM results WHERE student_id = 'THE_ID';
DELETE FROM test_sessions WHERE student_id = 'THE_ID';
DELETE FROM students WHERE id = 'THE_ID';
```

5. Reply to say it's done. Deletion can't be undone.

Never delete the admin account (the one named in `ADMIN_USER_ID`).
