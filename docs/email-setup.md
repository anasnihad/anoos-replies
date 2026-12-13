# Email for ANOOS SH R

The site sends two kinds of email: the link that confirms a new account's
address, and the sign-in link for a forgotten password.

It sends through Gmail with an app password, which needs no domain and reaches
any inbox (about 500 emails a day):

- `GMAIL_USER`: the Gmail address that sends.
- `GMAIL_APP_PASSWORD`: an app password from myaccount.google.com/apppasswords
  (2-Step Verification must be on).

Without them the site falls back to `EMAIL_SERVER` (any SMTP server), then to
Resend. Resend without a verified domain only reaches its own owner, so while
neither Gmail nor SMTP is set, new accounts are not asked to confirm.

Accounts made with a password must confirm their email before they can sign
in. Google sign-ups are already confirmed by Google.
