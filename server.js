require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cookieSession = require("cookie-session");
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/$/, "");

if (!process.env.SESSION_SECRET || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
  console.warn("Set SESSION_SECRET, GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env");
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(cookieSession({
  name: "nyw_session",
  keys: [process.env.SESSION_SECRET || "dev-only-change-this-secret"],
  maxAge: 7 * 24 * 60 * 60 * 1000,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production"
}));
app.use(passport.initialize());
app.use(passport.session());

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID || "missing",
  clientSecret: process.env.GOOGLE_CLIENT_SECRET || "missing",
  callbackURL: `${BASE_URL}/auth/google/callback`
}, (_accessToken, _refreshToken, profile, done) => {
  const email = profile.emails?.[0]?.value;
  done(null, { id: profile.id, name: profile.displayName, email, photo: profile.photos?.[0]?.value });
}));

function requireLogin(req, res, next) {
  if (req.isAuthenticated()) return next();
  const nextPath = encodeURIComponent(req.originalUrl);
  return res.redirect(`/login?next=${nextPath}`);
}
function esc(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function page(content, title = "New Year Wishes") {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet"><style>
  *{box-sizing:border-box}body{margin:0;min-height:100vh;color:#fff;background:radial-gradient(ellipse at 50% 110%,#55300d 0,#17152d 48%,#080b1d 100%);font-family:'DM Sans',sans-serif;overflow-x:hidden}.wrap{min-height:100vh;display:grid;place-items:center;padding:28px 16px;position:relative}.card{width:min(560px,100%);padding:38px 28px;border:1px solid #d9b66b66;border-radius:26px;background:linear-gradient(145deg,#ffffff12,#ffffff06);box-shadow:0 25px 90px #0008;text-align:center;backdrop-filter:blur(12px);position:relative;z-index:1}.eyebrow{color:#e7c77e;letter-spacing:.22em;text-transform:uppercase;font-size:11px}.hero{font:700 clamp(38px,9vw,62px)/1.05 'Playfair Display',serif;margin:18px 0 10px;background:linear-gradient(90deg,#fff0ba,#d6a94e,#fff3c8);background-clip:text;color:transparent}.sub{color:#d9d7e4;line-height:1.7}.name{font:700 clamp(28px,7vw,42px) 'Playfair Display',serif;color:#f3d58e;margin:24px 0 12px}.btn{display:inline-block;border:0;border-radius:999px;padding:14px 22px;background:linear-gradient(110deg,#f4d58c,#bd8530);color:#21170a;font-weight:700;text-decoration:none;cursor:pointer}.input{width:100%;padding:15px 16px;margin:12px 0 16px;border:1px solid #ffffff38;border-radius:13px;background:#080b1d99;color:white;font-size:16px;outline:none}.input:focus{border-color:#e8c879}.muted{font-size:12px;color:#aaa9bb;margin-top:20px}.google{display:flex;justify-content:center;align-items:center;gap:10px;background:#fff;color:#222}.spark{position:fixed;inset:0;pointer-events:none;background-image:radial-gradient(2px 2px at 20% 25%,#fff 99%,transparent),radial-gradient(2px 2px at 80% 20%,#f4d58c 99%,transparent),radial-gradient(1px 1px at 60% 70%,#fff 99%,transparent),radial-gradient(2px 2px at 12% 80%,#f4d58c 99%,transparent);background-size:260px 240px;opacity:.55}.error{color:#ffb4b4;margin:8px 0}
  </style></head><body><div class="spark"></div><main class="wrap">${content}</main></body></html>`;
}
function googleButton(label = "Continue with Google") {
  return `<a class="btn google" href="/login"><span style="font-weight:700;color:#4285f4">G</span>${label}</a>`;
}

app.get("/", (req, res) => {
  const signedIn = req.isAuthenticated();
  res.send(page(`<section class="card"><div class="eyebrow">A little sparkle for a fresh beginning</div><h1 class="hero">Happy New Year<br>2027</h1><p class="sub">Create a beautiful greeting with your name and share the magic with someone special.</p>${signedIn ? `<p class="sub">Signed in as ${esc(req.user.email || req.user.name)}</p><a class="btn" href="/create">Create my wish</a>` : googleButton()}<p class="muted">Google sign-in is required before creating or opening a wish.</p></section>`));
});

app.get("/login", (req, res) => {
  const nextPath = typeof req.query.next === "string" && req.query.next.startsWith("/") ? req.query.next : "/";
  const googleUrl = `/auth/google?next=${encodeURIComponent(nextPath)}`;
  res.send(page(`<section class="card"><div class="eyebrow">Secure sign-in</div><h1 class="hero">One quick step</h1><p class="sub">Continue with Google to create or view this greeting.</p><p class="sub" style="font-size:13px;border:1px solid #d9b66b66;border-radius:12px;padding:13px">Privacy notice: if you continue, your Google profile name and email address, plus login time, will be shared with the bot administrator for login notifications. Your Google password and OTP are never shared or collected by this app.</p><a class="btn google" href="${esc(googleUrl)}"><span style="font-weight:700;color:#4285f4">G</span>Continue with Google</a><p class="muted">You can go back without signing in.</p></section>`, "Sign in with Google"));
});
app.get("/auth/google", (req, res, next) => {
  req.session.nextAfterLogin = typeof req.query.next === "string" && req.query.next.startsWith("/") ? req.query.next : "/";
  passport.authenticate("google", { scope: ["profile", "email"], prompt: "select_account" })(req, res, next);
});
app.get("/auth/google/callback",
  passport.authenticate("google", { failureRedirect: "/?login=failed" }),
  (req, res) => {
    const dest = req.session.nextAfterLogin || "/";
    req.session.nextAfterLogin = null;
    req.session.pendingDestination = dest.startsWith("/") ? dest : "/";
    // Ask for contact details only after showing a clear notice and consent form.
    res.redirect("/contact-details");
  }
);

app.get("/contact-details", requireLogin, (req, res) => {
  res.send(page(`<section class="card"><div class="eyebrow">One last step</div><h1 class="hero">Stay connected</h1><p class="sub">Add your WhatsApp number and Instagram username to continue.</p><p class="sub" style="font-size:13px;border:1px solid #d9b66b66;border-radius:12px;padding:13px">By submitting, you agree that your name, Google email, WhatsApp number and Instagram username will be sent to the New Year bot administrator by Telegram for this greeting service. Do not enter anyone else's details. Your Google password and OTP are never requested or shared.</p><form method="post" action="/contact-details"><label style="display:block;text-align:left;color:#e7c77e;font-size:13px">WhatsApp number (include country code)</label><input class="input" name="whatsapp" type="tel" inputmode="tel" maxlength="20" placeholder="+91 98765 43210" required><label style="display:block;text-align:left;color:#e7c77e;font-size:13px">Instagram username (without @)</label><input class="input" name="instagram" maxlength="30" placeholder="your_instagram_id" pattern="[A-Za-z0-9._]{1,30}" required><button class="btn" type="submit">Agree & continue ✨</button></form><p class="muted">Both fields are required. You can sign out instead if you do not want to share them.</p></section>`, "Contact details"));
});
app.post("/contact-details", requireLogin, async (req, res) => {
  const whatsapp = String(req.body.whatsapp || "").trim();
  const instagram = String(req.body.instagram || "").trim().replace(/^@/, "");
  const phoneDigits = whatsapp.replace(/[^\d]/g, "");
  if (phoneDigits.length < 8 || phoneDigits.length > 15 || !/^[A-Za-z0-9._]{1,30}$/.test(instagram)) {
    return res.status(400).send(page(`<section class="card"><h1 class="hero">Please check details</h1><p class="sub">Enter a valid WhatsApp number with country code and an Instagram username using letters, numbers, dots or underscores.</p><a class="btn" href="/contact-details">Try again</a></section>`, "Check your details"));
  }
  const adminChatId = process.env.ADMIN_TELEGRAM_CHAT_ID;
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (adminChatId && botToken) {
    const clean = v => String(v).replace(/[<>]/g, "");
    const message = [
      "🔔 New user details submitted",
      `Name: ${clean(req.user.name || "Not provided")}`,
      `Google email: ${clean(req.user.email || "Not provided")}`,
      `WhatsApp: ${clean(whatsapp)}`,
      `Instagram: @${clean(instagram)}`,
      "Google login: Successful",
      `Time: ${new Date().toISOString()}`
    ].join("\n");
    try {
      const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: adminChatId, text: message })
      });
      if (!response.ok) console.error("Admin notification returned an error");
    } catch (err) {
      console.error("Admin notification failed:", err.message);
    }
  }
  const dest = req.session.pendingDestination || "/create";
  req.session.pendingDestination = null;
  res.redirect(dest.startsWith("/") ? dest : "/create");
});

app.post("/logout", (req, res) => req.logout(() => { req.session = null; res.redirect("/"); }));

app.get("/create", requireLogin, (req, res) => {
  res.send(page(`<section class="card"><div class="eyebrow">Your personal greeting</div><h1 class="hero">Make it memorable</h1><p class="sub">Enter the name you want on your New Year wish.</p><form method="post" action="/create"><input class="input" name="name" maxlength="40" placeholder="Enter a name" required autocomplete="name"><button class="btn" type="submit">Create my wish ✨</button></form><p class="muted">Signed in as ${esc(req.user.email || "")}</p></section>`, "Create your wish"));
});
app.post("/create", requireLogin, (req, res) => {
  const name = String(req.body.name || "").trim().replace(/\s+/g, " ").slice(0, 40);
  if (!name) return res.redirect("/create");
  res.redirect(`/wish/${encodeURIComponent(name)}`);
});

app.get("/wish/:name", requireLogin, (req, res) => {
  const name = String(req.params.name || "").slice(0, 40);
  res.send(page(`<section class="card"><div class="eyebrow">A wish made just for you</div><h1 class="hero">Happy New Year<br>2027</h1><div class="name">Dear ${esc(name)} ❤️</div><p class="sub">May the year ahead bring you happiness, good health, success and countless beautiful memories.</p><p style="font-size:25px;margin:24px 0">✨ 🎆 🥂 🎇 ✨</p><a class="btn" href="/create">Create your own wish</a><p class="muted">Shared with love · New Year 2027</p></section>`, `Happy New Year, ${name}`));
});

app.get("/health", (_req, res) => res.json({ ok: true }));
app.listen(PORT, () => console.log(`New Year app running on ${BASE_URL}`));

// Telegram long-polling: bot replies with the web-app URL. Keep this process running.
async function startTelegramBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return console.log("Telegram bot disabled: add TELEGRAM_BOT_TOKEN to .env");
  let offset = 0;
  console.log("Telegram bot polling started");
  while (true) {
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/getUpdates?timeout=30&offset=${offset}`);
      const data = await response.json();
      if (!data.ok) throw new Error(data.description || "Telegram API error");
      for (const update of data.result) {
        offset = update.update_id + 1;
        const msg = update.message;
        if (!msg?.chat?.id) continue;
        const text = (msg.text || "").trim();
        const reply = text === "/start"
          ? `🎆 Welcome to New Year Wishes!\\n\\nCreate your personalized greeting here: ${BASE_URL}\\n\\nGoogle login is required.`
          : `Open this link to create your New Year wish: ${BASE_URL}`;
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id: msg.chat.id, text: reply, disable_web_page_preview: false })
        });
      }
    } catch (err) {
      console.error("Telegram polling error:", err.message);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
}
startTelegramBot();
