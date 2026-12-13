# Backend: Firebase

Wellspring keeps profiles, friends, groups, check-ins, comments and chat in Cloud Firestore, and
signs people in with Sign in with Apple through Firebase Authentication. Everything the app
needs fits Firebase's free Spark plan; no billing account is required.

## Why Firebase

- Groups and friends sync live on every phone through Firestore listeners.
- The data rules (`application/firebase/firestore.rules`) are tested against the real
  Firestore emulator in CI: a full 12-person group, the 13th person being refused, outsiders
  being refused, and forged writes being refused (`application/test/emulator/`).
- The app talks to Firebase with the JavaScript SDK, so there is no native Firebase code to
  maintain.

CloudKit was the other option. It needs no new account, but sharing between people who are
not in each other's contacts is awkward, and it can only be tested on a Mac with Xcode.

## One-time setup (Nathan)

Signing in to Firebase and accepting its terms are yours to do.

1. Open https://console.firebase.google.com with your Google account and choose
   **Create a project**. Any name works, for example `lamplight`. Google Analytics can stay off.
2. **Build > Authentication > Get started > Sign-in method > Apple > Enable > Save.**
   An iPhone-only app needs nothing else on this screen (the Services ID and key fields are
   for web and Android sign-in).
3. **Build > Firestore Database > Create database.** Pick a location near your testers
   (for example `nam5 (United States)`) and start in **production mode**.
4. Put the data rules in place. Either paste `application/firebase/firestore.rules` into
   **Firestore > Rules** and press **Publish**, or from `application/`:

   ```sh
   npx firebase login
   npx firebase deploy --only firestore --project <your-project-id>
   ```

5. **Project settings (gear) > General > Your apps > Add app > Web (`</>`).** Name it
   `Wellspring`; hosting stays off. Firebase shows a `firebaseConfig` block. Copy
   `application/.env.example` to `application/.env` and fill in the six values from it.
   (The iPhone app uses the JavaScript SDK, which reads the web app's settings.) Add
   `EXPO_PUBLIC_SUPPORT_EMAIL` too, so Settings shows Contact us; App Review looks for a way to
   reach you from the app.

`application/.env` is ignored by git. The values in it identify the project; the data rules
decide who can read and write.

## Free plan headroom

The Spark plan allows 50,000 document reads and 20,000 writes a day and 1 GiB of storage.
A check-in costs a few writes per group it is shared with, and opening a group reads at most
two weeks of its check-ins (12 people x 14 days). Photos are stored as small JPEGs inside the
check-in, because Firebase Storage needs the paid Blaze plan: up to three per check-in, each at
most 300,000 base64 characters, so a check-in stays under Firestore's 1 MiB document limit.
Check-ins saved before the photo list hold a single `photo`; the app reads it as a list of one.

## Data layout

```
users/{uid}                        name, friend code, username, personal streak, profile color
                                   (0-4, or null for one picked from the uid), favorite verse
users/{uid}/checkins/{day}         your check-in for a day: passages, note, up to 3 photos;
                                   you and your friends read it
users/{uid}/settings/main          the up to 3 groups you pinned to Main, and the people you
                                   blocked (up to 500); only you read it
users/{uid}/settings/stats         your lifetime reading: every chapter you've logged (a hex
                                   bitmap, one bit per chapter of the Bible) and your longest
                                   streak; updated each time you log; only you read it
friendCodes/{code}                 friend code -> uid
usernames/{name}                   username -> uid; claimed with the profile change, so each is
                                   taken once, and freed when you change it or delete your account
friendships/{a_b}                  pending request or friendship between two people
groups/{gid}                       name, owner, invite code, join mode, reading plan, this
                                   week's passage (set by admins, shown at the top of Notes)
groups/{gid}/members/{uid}         one per member, any number: name, role, how they joined
groups/{gid}/days/{day}            who read on a day, for the week, calendar and group streak
groupCodes/{code}                  invite code -> group id
groups/{gid}/checkins/{uid_day}    a member's check-in as shared with the group
groups/{gid}/readingWeeks/{day}    member-visible weekly goal and optional stake, set by the owner
groups/{gid}/checkins/{id}/comments
groups/{gid}/messages
groups/{gid}/prayers
reports/{rid}                      a report of a post or profile: who sent it, whose it is, the
                                   document's path, the reason and the post's words; the app can
                                   send one but never read it
```

A day is the reader's own calendar date on their phone, and weeks run Monday to Sunday. A
group's streak grows on each day every member checks in.

Lifetime reading in `settings/stats` is counted from the check-ins the app reads to recount
your streak, the last 400 days. Chapters counted once stay counted, so reading older than
that is missing only for accounts that logged it before the stats document existed.

## Reports and blocking

Anyone can report someone else's chat message, prayer request, shared quiet time, comment or
profile, and block a person from their profile or from anything they posted. Blocking is
private: it ends any friendship or request between you and hides their posts, comments, friend
requests and nudges on your phone. They aren't told, and they can still see what you post in
groups you share.

Reports are only readable in the Firebase console: **Firestore Database > Data > reports**.
Each one has `path`, the document reported. To act on it, delete that document in the console,
remove the person from the group (an admin can, from Members), or delete their account in
**Authentication > Users**. App Review expects reports to be looked at promptly, so check the
collection often once the app is public. The words of a reported post are kept in `text`, so a
report still makes sense after the post is gone.

When an owner deletes a group, the group and its code are removed, and its check-ins,
comments and messages can no longer be read by anyone, because the rules only let members
read them. The client cannot delete other members' documents; a scheduled cleanup function
could remove them later, but that needs the Blaze plan.

## Running against the emulator

```sh
cd application
npm run test:emulator          # needs Java 21
```

To point a development build at a local emulator, set `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST`
in `application/.env` to the computer's LAN address and run `npx firebase emulators:start`.
For the iOS Simulator, `127.0.0.1` works, and the `.env` can use a `demo-` project id with
placeholder values, so nothing reaches a real project.

A development build pointed at the emulator also shows "Sign in as a test person" on the
sign-in screen. Each tap makes a new anonymous account on the emulator, so you can try the
app without an Apple ID and sign out to come back as someone else. Release builds and builds
against the real project never show it.
