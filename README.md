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

You need two free accounts: GitHub (hosts the website) and Supabase (stores the answers). The AI check also needs an Anthropic API key, which costs a little per use. Each day costs well under a cent with the default model.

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

### 3. Set up email (custom SMTP)

Supabase's built-in email only sends to people on your Supabase team, and only 2 emails an hour. It also won't let you edit the email text. So your partner can't sign in until you hook up your own email sender. A Gmail account works and is free.

**Make a Gmail app password:**

1. Go to [myaccount.google.com](https://myaccount.google.com) → **Security**. Turn on **2-Step Verification** if it's off.
2. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords). Name it "Supabase" and click **Create**.
3. Copy the 16-letter password. You only see it once.

**Add it to Supabase:**

1. Go to **Authentication → Emails → SMTP Settings**. Turn on **Enable custom SMTP**.
2. Fill in:
   - Sender email: your Gmail address
   - Sender name: Sharing a Brain Cell
   - Host: `smtp.gmail.com`
   - Port: `465`
   - Username: your full Gmail address
   - Password: the app password, with no spaces
3. Click **Save**.

Emails will come from your Gmail address, so your partner will see it. If you'd rather not, Brevo has a free plan that works the same way.

### 4. Turn on email sign-in

1. In Supabase, go to **Authentication → URL Configuration**.
2. Set **Site URL** to your GitHub Pages address from step 1.
3. Go to **Authentication → Emails → Templates → Magic Link**. Add this line so the email also has a 6-digit code:

   ```
   <p>Or type this code in the app: {{ .Token }}</p>
   ```

   Why: on iPhone, an app saved to the home screen can't open email links. The link opens in Safari instead. The code lets you sign in inside the app.

### 5. Turn on the AI check (optional)

Without this step, the app still works. You just won't see an AI score, and you judge each guess yourselves.

1. Get an API key at [console.anthropic.com](https://console.anthropic.com).
2. Install the Supabase command-line tool. See [the install guide](https://supabase.com/docs/guides/local-development/cli/getting-started).
3. In this folder, run:

   ```
   supabase login
   supabase link --project-ref YOUR-PROJECT-REF
   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
   supabase functions deploy check-guess
   ```

   Your project ref is the part of your Project URL before `.supabase.co`.

The key lives on Supabase's server, never in the website code. Never put it in `config.js`.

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
