# Security

What Vertikal does to protect you, your clients and your network.

## Keys and secrets

- API keys have 256 random bits. Only their SHA-256 is stored.
- Webhook secrets are encrypted with AES-256-GCM.
- Clients are isolated in every query: a video of another client answers `404`, as if it did not exist.

## Signing in

- There are no passwords. A link works once, for 15 minutes, and only after a click, so that mail scanners do not use it up.
- The answer is the same whether an e-mail has an account or not, and attempts are limited.
- The session is an `HttpOnly` cookie, of which only a hash is stored. Changes are refused when they come from another site.
- Members cannot see keys, secrets or invitations. Administrators cannot see the videos or files of clients.

## Addresses sent by clients

A malicious address could try to reach your internal network. For photos, logos, music and webhooks:

- Private, loopback, link-local and other special addresses are refused, in IPv4 and IPv6.
- The check runs again when the connection opens, over the address actually used. Changing the DNS answer in between does not help.
- It runs again on every redirect. Webhooks require `https` and follow none.

## Files

- The type comes from the bytes, not from the name or the header.
- The dimensions are read before the image is opened, so a small file cannot expand into a giant one.
- Size, resolution and time are limited. SVG is not accepted.

## Making the video

- Each video is made in its own process, without passwords in its environment. It is stopped at the time limit and its folder is always deleted.
- FFmpeg runs without a shell and never receives text from the client.
- Containers run without root and with a read-only file system.

## Data

Finished videos, their covers and the data behind them are deleted after the [retention time](manage), or as soon as the client asks. Previews are never stored.

No data goes to other services: there is no AI, no analytics and no third-party script on the site.
