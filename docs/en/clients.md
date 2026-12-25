# Manage clients

The operator has a panel of their own, at `/admin`. It invites clients, sets limits, suspends accounts and shows how much each one uses.

## Create the first administrator

Administrators are created only on the command line.

```sh
docker compose run --rm api node src/entrypoints/admin-cli.ts admin:create --email you@example.com
```

It prints a link to sign in, valid for 15 minutes. After that, the sign-in page sends you links by e-mail. Without [e-mail set up](configuration), ask for one on the command line:

```sh
docker compose run --rm api node src/entrypoints/admin-cli.ts link --email you@example.com
```

## Invite a client

**Invite client** asks for a name, the owner's e-mail and two monthly limits: videos and test videos. All the keys and people of the client share them. The invitation works for 7 days. Without e-mail set up, the panel shows the link for you to send.

## What you see

Usage, failures by reason, space and people. The videos, files and brands of clients are never shown: that is theirs.

**History** keeps who did what and when: invitations, keys, limits, suspensions and closed accounts, whether done here, by the client or on the command line.

## Suspend or close

| Action | What happens |
| --- | --- |
| Suspend | People and keys stop working at once. Nothing is deleted, and videos in the queue are still made |
| Resume | Everything works again |
| Close account | Access ends at once. Videos, files, brands and people are erased for good within minutes. Only the numbers and the history remain, without the e-mails of the client's people |

A closed account cannot be reopened.
