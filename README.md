# Sharing a Brain Cell

A daily question game for two people.

Each day you both get the same question. You answer it for yourself, then guess what your partner said. Once you've both answered, you see the results. An AI scores how close each guess was, and the person whose answer it was gets the final say: spot on, close, or not quite.

It's a website that works like an app. On iPhone, open it in Safari, tap Share, then **Add to Home Screen**.

## Try it right now (demo mode)

With no setup, the app runs in demo mode. Everything is saved in your browser, and you play as both partners using the "Switch partner" button at the top.

To run it on your computer:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Setting it up for real

You need two free accounts: GitHub (hosts the website) and Supabase (stores the answers). The AI check also needs an API key. Groq has a free one. Claude's costs a little per use.

### 1. Put the website on GitHub Pages

1. Push this folder to a GitHub repo.
2. On GitHub, go to the repo's **Settings → Pages**.
3. Under "Build and deployment", pick **Deploy from a branch**, then **main** and **/ (root)**. Save.
4. After a minute, your site is live at `https://YOUR-USERNAME.github.io/REPO-NAME/`.

### 2. Make a Supabase project

1. Sign up at [supabase.com](https://supabase.com) and create a new project. Any region is fine.
2. Go to **SQL Editor → New query**. Paste in all of `supabase/schema.sql` and click **Run**.
3. Go to **Project Settings → API**. Copy the **Project URL** and the **publishable** (or "anon public") key.
   The Project URL looks like `https://abcdefgh.supabase.co`. It is not the dashboard link in your browser's address bar.
4. Paste both into `js/config.js`. These are safe to make public. The database rules decide who can see what.

### 3. Add the PIN sign-in

1. In **SQL Editor → New query**, paste in all of `supabase/02-passcode-pairing.sql` and click **Run**. (Run `schema.sql` first if you haven't yet.)
   If the app later says "permission denied for table members", also run `supabase/03-fix-access.sql` the same way.
2. Go to **Authentication → Sign In / Providers**. Turn on **Allow anonymous sign-ins**.

That's it. No email setup needed.

How signing in works:

- Each phone gets its own account in the background. No email or password.
- When you start or join a pair, you pick a name and a PIN (4 to 8 numbers).
- On a new phone, or after clearing Safari, tap **Sign back in**. Enter your pair code, your name, and your PIN. Your old answers come with you.
- After 5 wrong PINs, that name is locked for 15 minutes.
- Nobody can read the PINs from the app, not even your partner. They're stored scrambled.

One iPhone thing to know: Safari and the home-screen app keep separate logins. If you start in Safari and then add it to your home screen, use **Sign back in** once in the home-screen app.

### 4. Turn on the AI check (optional)

Without this step, the app still works. You just won't see an AI score, and you judge each guess yourselves.

You can use a free AI (Groq) or a paid one (Claude). Pick one.

**Option A: Groq (free, no credit card)**

1. Go to [console.groq.com](https://console.groq.com) and sign up.
2. Go to **API Keys → Create API Key**. Copy it. It starts with `gsk_`.
3. Optional, for extra privacy: go to **Settings → Data Controls** and turn on **Zero Data Retention**.

The secret name for this key is `GROQ_API_KEY`.

**Option B: Claude (paid, pay-as-you-go)**

1. Go to [console.anthropic.com](https://console.anthropic.com) and sign in. A Claude Pro plan doesn't include API use.
2. Add a small amount of credit under **Billing**.
3. Go to **API Keys → Create Key**. Copy it. It starts with `sk-ant-`.

The secret name for this key is `ANTHROPIC_API_KEY`.

**Add it to Supabase (all in the browser)**

1. Go to **Edge Functions → Secrets**. Add a secret with the name from above (`GROQ_API_KEY` or `ANTHROPIC_API_KEY`) and paste your key as the value.
2. Go to **Edge Functions → Functions → Deploy a new function → Via Editor**.
3. Delete the sample code. Paste in all of `supabase/functions/check-guess/index.ts`.
4. Name the function exactly `check-guess`, then click **Deploy**.

To test: both of you answer a question. The results screen should show "AI: 85/100…" under each guess.

If it says "No AI score yet", open the function in Supabase and check its **Logs**. If you see a 401 error, go to the function's **Details** and turn off **Verify JWT**. The function already checks who's signed in by itself.

The key lives on Supabase's server, never in the website code. Never put it in `config.js`.

Prefer the command line? This does the same thing:

```
supabase login
supabase link --project-ref YOUR-PROJECT-REF
supabase secrets set GROQ_API_KEY=gsk_...
supabase functions deploy check-guess
```

## How it works

| File | What it does |
| --- | --- |
| `index.html` | The page itself. |
| `css/styles.css` | Colors, fonts, layout. |
| `js/app.js` | The screens, buttons, and scoring. |
| `js/backend.js` | Saving and loading. Has a demo version and a real (Supabase) version. |
| `js/questions.js` | All the questions. Add your own at the end. |
| `js/match.js` | A simple word-matching check, used in demo mode. |
| `supabase/schema.sql` | The database tables and privacy rules. |
| `supabase/functions/check-guess/` | The server code that asks the AI to score guesses. |

A few rules the database enforces:

- You can't see your partner's answer until you've answered too.
- Answers are locked once you submit them.
- Only the person whose answer it was can judge the guess about it.
- Nobody outside your pair can see anything.

Each pair gets its own shuffled order of questions, so you go through all of them before any repeat. The new question shows up at midnight in the time zone of whoever started the pair.

## Ideas for later

- AI-written bonus questions
- Reminders when your partner has answered
- Weekly recap of your best matches
- Skip a question you don't like
- A real iPhone app, by wrapping this site with Capacitor
